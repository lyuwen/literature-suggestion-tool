// src/services/semantic-search-service.ts
import { LiteratureRecord, SearchOptions, SearchResult, LiteratureService } from '../interfaces/literature-service';

// Simple text embedding simulation for demo
// In production, use actual embedding models (OpenAI, SentenceTransformers, etc.)
class SimpleEmbedding {
  private vocabulary: Set<string>;
  private wordVectors: Map<string, number[]>;
  
  constructor() {
    this.vocabulary = new Set();
    this.wordVectors = new Map();
    this.initializeVocabulary();
  }
  
  private initializeVocabulary(): void {
    // Common academic words
    const academicWords = [
      'machine', 'learning', 'deep', 'neural', 'network', 'algorithm', 'model',
      'data', 'analysis', 'experiment', 'result', 'method', 'approach',
      'system', 'framework', 'technique', 'performance', 'accuracy',
      'natural', 'language', 'processing', 'computer', 'vision',
      'reinforcement', 'quantum', 'computing', 'bioinformatics',
      'security', 'privacy', 'distributed', 'cloud', 'edge'
    ];
    
    // Initialize random vectors for each word
    for (const word of academicWords) {
      this.vocabulary.add(word);
      // Create a simple 16-dimensional vector
      const vector = Array.from({length: 16}, () => Math.random() * 2 - 1);
      // Normalize
      const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
      this.wordVectors.set(word, vector.map(v => v / magnitude));
    }
  }
  
  embed(text: string): number[] {
    const words = text.toLowerCase().split(/\W+/).filter(w => w.length > 2);
    const vectors: number[][] = [];
    
    for (const word of words) {
      if (this.wordVectors.has(word)) {
        vectors.push(this.wordVectors.get(word)!);
      }
    }
    
    if (vectors.length === 0) {
      return Array(16).fill(0);
    }
    
    // Average the word vectors
    const result = Array(16).fill(0);
    for (const vector of vectors) {
      for (let i = 0; i < 16; i++) {
        result[i] += vector[i];
      }
    }
    
    const magnitude = Math.sqrt(result.reduce((sum, val) => sum + val * val, 0));
    return magnitude === 0 ? result : result.map(v => v / magnitude);
  }
  
  cosineSimilarity(vec1: number[], vec2: number[]): number {
    let dot = 0;
    let mag1 = 0;
    let mag2 = 0;
    
    for (let i = 0; i < vec1.length; i++) {
      dot += vec1[i] * vec2[i];
      mag1 += vec1[i] * vec1[i];
      mag2 += vec2[i] * vec2[i];
    }
    
    mag1 = Math.sqrt(mag1);
    mag2 = Math.sqrt(mag2);
    
    if (mag1 === 0 || mag2 === 0) return 0;
    return dot / (mag1 * mag2);
  }
}

export class SemanticSearchService implements LiteratureService {
  private literatureDatabase: LiteratureRecord[];
  private embeddings: Map<string, number[]>;
  private embeddingModel: SimpleEmbedding;
  
  constructor(literatureData: LiteratureRecord[]) {
    this.literatureDatabase = literatureData;
    this.embeddingModel = new SimpleEmbedding();
    this.embeddings = new Map();
    
    // Pre-compute embeddings for all literature
    this.precomputeEmbeddings();
  }
  
  private precomputeEmbeddings(): void {
    for (const record of this.literatureDatabase) {
      // Combine title, abstract, and keywords for better representation
      const text = `${record.title} ${record.abstract} ${record.keywords.join(' ')}`;
      const embedding = this.embeddingModel.embed(text);
      this.embeddings.set(record.id, embedding);
    }
  }
  
  async search(query: string, options: SearchOptions = {}): Promise<SearchResult[]> {
    const limit = options.limit || 10;
    const minScore = options.minScore || 0.3;
    
    const queryEmbedding = this.embeddingModel.embed(query);
    const results: SearchResult[] = [];
    
    for (const record of this.literatureDatabase) {
      const recordEmbedding = this.embeddings.get(record.id)!;
      const similarity = this.embeddingModel.cosineSimilarity(queryEmbedding, recordEmbedding);
      
      if (similarity > minScore) {
        results.push({
          record,
          score: similarity,
          explanation: this.generateSemanticExplanation(record, query, similarity)
        });
      }
    }
    
    // Sort by similarity score
    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }
  
  async getById(id: string): Promise<LiteratureRecord | null> {
    return this.literatureDatabase.find(record => record.id === id) || null;
  }
  
  async batchSearch(queries: string[], options: SearchOptions = {}): Promise<SearchResult[][]> {
    // More efficient batch processing
    const queryEmbeddings = queries.map(q => this.embeddingModel.embed(q));
    const allResults: SearchResult[][] = [];
    
    for (let i = 0; i < queries.length; i++) {
      const queryEmbedding = queryEmbeddings[i];
      const query = queries[i];
      const results: SearchResult[] = [];
      
      for (const record of this.literatureDatabase) {
        const recordEmbedding = this.embeddings.get(record.id)!;
        const similarity = this.embeddingModel.cosineSimilarity(queryEmbedding, recordEmbedding);
        
        if (similarity > (options.minScore || 0.3)) {
          results.push({
            record,
            score: similarity,
            explanation: this.generateSemanticExplanation(record, query, similarity)
          });
        }
      }
      
      allResults.push(results
        .sort((a, b) => b.score - a.score)
        .slice(0, options.limit || 10));
    }
    
    return allResults;
  }
  
  private generateSemanticExplanation(record: LiteratureRecord, query: string, similarity: number): string {
    const highSimilarity = similarity > 0.7;
    const mediumSimilarity = similarity > 0.5;
    
    if (highSimilarity) {
      return `Highly semantically similar (score: ${similarity.toFixed(2)}) to your query about "${query.substring(0, 50)}..."`;
    } else if (mediumSimilarity) {
      return `Semantically related (score: ${similarity.toFixed(2)}) to concepts in your query`;
    } else {
      return `Some semantic overlap (score: ${similarity.toFixed(2)}) with your research topic`;
    }
  }
  
  // Helper method to add new literature
  async addLiterature(record: LiteratureRecord): Promise<void> {
    this.literatureDatabase.push(record);
    const text = `${record.title} ${record.abstract} ${record.keywords.join(' ')}`;
    const embedding = this.embeddingModel.embed(text);
    this.embeddings.set(record.id, embedding);
  }
}