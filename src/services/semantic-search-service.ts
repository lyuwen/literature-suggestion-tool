// src/services/semantic-search-service.ts
import { LiteratureRecord, SearchOptions, SearchResult, LiteratureService } from '../interfaces/literature-service';
import { EmbeddingService, getEmbeddingService, EmbeddingServiceOptions } from './embedding-service';

export class SemanticSearchService implements LiteratureService {
  private literatureDatabase: LiteratureRecord[];
  private embeddings: Map<string, number[]>;
  private embeddingService!: EmbeddingService;
  private isInitialized: boolean = false;
  
  constructor(literatureData: LiteratureRecord[], embeddingOptions?: EmbeddingServiceOptions) {
    this.literatureDatabase = literatureData;
    this.embeddings = new Map();
    
    // Initialize embedding service
    this.initializeEmbeddingService(embeddingOptions).catch(error => {
      console.error('Failed to initialize embedding service:', error);
      this.embeddingService = null as any; // Will be handled in initialization
    });
  }
  
  private async initializeEmbeddingService(options?: EmbeddingServiceOptions): Promise<void> {
    try {
      this.embeddingService = await getEmbeddingService(options);
      console.log(`Semantic search using: ${this.embeddingService.getProviderName()}`);
      console.log(`Embedding dimensions: ${this.embeddingService.getDimensions()}`);
      
      // Pre-compute embeddings for all literature
      await this.precomputeEmbeddings();
      this.isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize embedding service:', error);
      // Create a mock embedding service as fallback
      this.embeddingService = await getEmbeddingService({ provider: 'mock' });
      await this.precomputeEmbeddings();
      this.isInitialized = true;
    }
  }
  
  private async precomputeEmbeddings(): Promise<void> {
    console.log(`Pre-computing embeddings for ${this.literatureDatabase.length} papers...`);
    
    const texts = this.literatureDatabase.map(record => 
      `${record.title} ${record.abstract} ${record.keywords?.join(' ') || ''}`
    );
    
    try {
      const embeddings = await this.embeddingService.embedBatch(texts);
      
      for (let i = 0; i < this.literatureDatabase.length; i++) {
        const record = this.literatureDatabase[i];
        const embedding = embeddings[i];
        this.embeddings.set(record.id, embedding);
        
        // Store embedding in the record for persistence
        record.embedding = embedding;
      }
      
      console.log('Embeddings pre-computed successfully');
    } catch (error) {
      console.error('Failed to pre-compute embeddings:', error);
      // Initialize with empty embeddings
      for (const record of this.literatureDatabase) {
        this.embeddings.set(record.id, new Array(this.embeddingService.getDimensions()).fill(0));
      }
    }
  }
  
  private async waitForInitialization(): Promise<void> {
    if (!this.isInitialized) {
      // Wait for initialization to complete
      await new Promise(resolve => setTimeout(resolve, 100));
      if (!this.isInitialized) {
        throw new Error('Embedding service not initialized');
      }
    }
  }
  
  async search(query: string, options?: SearchOptions): Promise<SearchResult[]> {
    await this.waitForInitialization();
    
    const limit = options?.limit || 10;
    const minScore = options?.minScore || 0.3;
    
    // Get query embedding
    let queryEmbedding: number[];
    try {
      queryEmbedding = await this.embeddingService.embed(query);
    } catch (error) {
      console.error('Failed to embed query:', error);
      // Return empty results if embedding fails
      return [];
    }
    
    // Calculate similarities
    const results: SearchResult[] = [];
    
    for (const record of this.literatureDatabase) {
      const recordEmbedding = this.embeddings.get(record.id);
      if (!recordEmbedding) continue;
      
      const similarity = this.embeddingService.cosineSimilarity(queryEmbedding, recordEmbedding);
      
      if (similarity >= minScore) {
        results.push({
          record,
          score: similarity,
          explanation: this.generateExplanation(query, record, similarity)
        });
      }
    }
    
    // Sort by score descending and apply limit
    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }
  
  async batchSearch(queries: string[], options?: SearchOptions): Promise<SearchResult[][]> {
    await this.waitForInitialization();
    
    const limit = options?.limit || 5;
    const minScore = options?.minScore || 0.3;
    
    // Get embeddings for all queries
    let queryEmbeddings: number[][];
    try {
      queryEmbeddings = await this.embeddingService.embedBatch(queries);
    } catch (error) {
      console.error('Failed to embed queries:', error);
      // Return empty results for all queries
      return queries.map(() => []);
    }
    
    const allResults: SearchResult[][] = [];
    
    for (let i = 0; i < queries.length; i++) {
      const query = queries[i];
      const queryEmbedding = queryEmbeddings[i];
      const results: SearchResult[] = [];
      
      for (const record of this.literatureDatabase) {
        const recordEmbedding = this.embeddings.get(record.id);
        if (!recordEmbedding) continue;
        
        const similarity = this.embeddingService.cosineSimilarity(queryEmbedding, recordEmbedding);
        
        if (similarity >= minScore) {
          results.push({
            record,
            score: similarity,
            explanation: this.generateExplanation(query, record, similarity)
          });
        }
      }
      
      allResults.push(
        results
          .sort((a, b) => b.score - a.score)
          .slice(0, limit)
      );
    }
    
    return allResults;
  }
  
  async getById(id: string): Promise<LiteratureRecord | null> {
    return this.literatureDatabase.find(record => record.id === id) || null;
  }
  
  async addLiterature(record: LiteratureRecord): Promise<void> {
    this.literatureDatabase.push(record);
    
    // Compute and store embedding
    const text = `${record.title} ${record.abstract} ${record.keywords?.join(' ') || ''}`;
    try {
      const embedding = await this.embeddingService.embed(text);
      this.embeddings.set(record.id, embedding);
      record.embedding = embedding;
    } catch (error) {
      console.error('Failed to embed new literature:', error);
      const embedding = new Array(this.embeddingService.getDimensions()).fill(0);
      this.embeddings.set(record.id, embedding);
      record.embedding = embedding;
    }
  }
  
  async updateLiterature(id: string, updates: Partial<LiteratureRecord>): Promise<void> {
    const index = this.literatureDatabase.findIndex(record => record.id === id);
    if (index === -1) return;
    
    // Update the record
    this.literatureDatabase[index] = { ...this.literatureDatabase[index], ...updates };
    const record = this.literatureDatabase[index];
    
    // Recompute embedding if title, abstract, or keywords changed
    if (updates.title || updates.abstract || updates.keywords) {
      const text = `${record.title} ${record.abstract} ${record.keywords?.join(' ') || ''}`;
      try {
        const embedding = await this.embeddingService.embed(text);
        this.embeddings.set(record.id, embedding);
        record.embedding = embedding;
      } catch (error) {
        console.error('Failed to re-embed updated literature:', error);
      }
    }
  }
  
  async removeLiterature(id: string): Promise<void> {
    const index = this.literatureDatabase.findIndex(record => record.id === id);
    if (index !== -1) {
      this.literatureDatabase.splice(index, 1);
      this.embeddings.delete(id);
    }
  }
  
  private generateExplanation(query: string, record: LiteratureRecord, similarity: number): string {
    const provider = this.embeddingService.getProviderName();
    const dimensions = this.embeddingService.getDimensions();
    
    let explanation = `Semantic similarity: ${similarity.toFixed(3)}`;
    explanation += ` (${provider}, ${dimensions}D)`;
    
    // Add context about what matched
    const queryWords = query.toLowerCase().split(/\W+/);
    const recordText = `${record.title} ${record.abstract}`.toLowerCase();
    
    const matchingKeywords = record.keywords?.filter(keyword => 
      queryWords.some(word => keyword.toLowerCase().includes(word))
    ) || [];
    
    if (matchingKeywords.length > 0) {
      explanation += ` | Keywords: ${matchingKeywords.slice(0, 3).join(', ')}`;
    }
    
    return explanation;
  }
  
  // Get statistics about the embedding service
  getEmbeddingStats(): {
    provider: string;
    dimensions: number;
    totalEmbeddings: number;
    averageSimilarity?: number;
  } {
    return {
      provider: this.embeddingService.getProviderName(),
      dimensions: this.embeddingService.getDimensions(),
      totalEmbeddings: this.embeddings.size
    };
  }
  
  // Test the embedding service with sample queries
  async testEmbeddingService(sampleQueries: string[] = ['machine learning', 'natural language processing']): Promise<any> {
    await this.waitForInitialization();
    
    const results: any[] = [];
    
    for (const query of sampleQueries) {
      try {
        const embedding = await this.embeddingService.embed(query);
        results.push({
          query,
          embeddingLength: embedding.length,
          embeddingSample: embedding.slice(0, 3), // First 3 values
          provider: this.embeddingService.getProviderName()
        });
      } catch (error: any) {
        results.push({
          query,
          error: error.message,
          provider: this.embeddingService.getProviderName()
        });
      }
    }
    
    return {
      provider: this.embeddingService.getProviderName(),
      dimensions: this.embeddingService.getDimensions(),
      testResults: results
    };
  }
}