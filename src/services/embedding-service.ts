// src/services/embedding-service.ts
// Import will be dynamic to avoid build issues
// import { Transformers } from '@xenova/transformers';

export interface EmbeddingProvider {
  name: string;
  dimensions: number;
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
  isAvailable(): Promise<boolean>;
}

export interface EmbeddingServiceOptions {
  provider: 'sentence-transformers' | 'openai' | 'mock';
  modelName?: string;
  apiKey?: string;
  baseUrl?: string;
  dimensions?: number;
  maxLength?: number;
  batchSize?: number;
}

// Base embedding provider class
abstract class BaseEmbeddingProvider implements EmbeddingProvider {
  abstract name: string;
  abstract dimensions: number;
  
  async embed(text: string): Promise<number[]> {
    const results = await this.embedBatch([text]);
    return results[0];
  }
  
  abstract embedBatch(texts: string[]): Promise<number[][]>;
  abstract isAvailable(): Promise<boolean>;
  
  protected normalizeVector(vector: number[]): number[] {
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    if (magnitude === 0) return vector;
    return vector.map(v => v / magnitude);
  }
  
  protected truncateText(text: string, maxLength: number = 512): string {
    // Simple truncation - in production, use proper tokenization
    return text.length > maxLength ? text.substring(0, maxLength) : text;
  }
}

// SentenceTransformers provider using @xenova/transformers
class SentenceTransformersProvider extends BaseEmbeddingProvider {
  name = 'sentence-transformers';
  dimensions: number;
  private model: any;
  private initialized: boolean = false;
  
  constructor(
    private modelName: string = 'Xenova/all-MiniLM-L6-v2',
    dimensions?: number
  ) {
    super();
    this.dimensions = dimensions || 384; // Default for all-MiniLM-L6-v2
  }
  
  async initialize(): Promise<void> {
    if (this.initialized) return;
    
    try {
      // Dynamically import Transformers to avoid build issues
      const transformers = await import('@xenova/transformers');
      
      // Initialize the transformer pipeline
      this.model = await transformers.pipeline(
        'feature-extraction',
        this.modelName,
        { quantized: false } // Use full precision for better quality
      );
      this.initialized = true;
      console.log(`SentenceTransformers initialized with model: ${this.modelName}`);
    } catch (error) {
      console.error('Failed to initialize SentenceTransformers:', error);
      throw error;
    }
  }
  
  async isAvailable(): Promise<boolean> {
    try {
      await this.initialize();
      return this.initialized && this.model !== undefined;
    } catch (error) {
      return false;
    }
  }
  
  async embedBatch(texts: string[]): Promise<number[][]> {
    await this.initialize();
    
    if (!this.model) {
      throw new Error('SentenceTransformers model not initialized');
    }
    
    const embeddings: number[][] = [];
    
    for (const text of texts) {
      try {
        const truncatedText = this.truncateText(text, 512);
        const result = await this.model(truncatedText, {
          pooling: 'mean',
          normalize: true
        });
        
        // Convert tensor to array
        const embedding = Array.from(result.data as any);
        embeddings.push(this.normalizeVector(embedding as number[]));
      } catch (error) {
        console.error(`Error embedding text: ${text.substring(0, 50)}...`, error);
        // Return zero vector as fallback
        embeddings.push(new Array(this.dimensions).fill(0));
      }
    }
    
    return embeddings;
  }
}

// OpenAI-compatible API provider
class OpenAICompatibleProvider extends BaseEmbeddingProvider {
  name = 'openai-compatible';
  dimensions: number;
  
  constructor(
    private apiKey: string,
    private baseUrl: string = 'https://api.openai.com/v1',
    private modelName: string = 'text-embedding-3-small',
    dimensions?: number
  ) {
    super();
    this.dimensions = dimensions || 1536; // Default for text-embedding-3-small
  }
  
  async isAvailable(): Promise<boolean> {
    // Check if API key is provided and we can make a request
    if (!this.apiKey || this.apiKey.trim() === '') {
      return false;
    }
    
    // Try a simple health check
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      });
      return response.ok;
    } catch (error) {
      return false;
    }
  }
  
  async embedBatch(texts: string[]): Promise<number[][]> {
    if (!this.apiKey) {
      throw new Error('OpenAI API key not provided');
    }
    
    const embeddings: number[][] = [];
    
    // Process in batches to avoid rate limits
    const batchSize = 20; // OpenAI's recommendation
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      
      try {
        const response = await fetch(`${this.baseUrl}/embeddings`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: this.modelName,
            input: batch.map(text => this.truncateText(text, 8192)), // OpenAI max
            encoding_format: 'float' // Or 'base64' for compression
          })
        });
        
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`OpenAI API error: ${response.status} - ${errorText}`);
        }
        
        const data = await response.json();
        
        // Extract embeddings from response
        const responseData = data as any;
        for (const item of responseData.data) {
          embeddings.push(this.normalizeVector(item.embedding));
        }
      } catch (error) {
        console.error('OpenAI embedding error:', error);
        // Return zero vectors as fallback
        for (const _ of batch) {
          embeddings.push(new Array(this.dimensions).fill(0));
        }
      }
    }
    
    return embeddings;
  }
}

// Mock provider for testing/fallback
class MockEmbeddingProvider extends BaseEmbeddingProvider {
  name = 'mock';
  dimensions = 16;
  
  private vocabulary: Set<string>;
  private wordVectors: Map<string, number[]>;
  
  constructor() {
    super();
    this.vocabulary = new Set();
    this.wordVectors = new Map();
    this.initializeVocabulary();
  }
  
  private initializeVocabulary(): void {
    const academicWords = [
      'machine', 'learning', 'deep', 'neural', 'network', 'algorithm', 'model',
      'data', 'analysis', 'experiment', 'result', 'method', 'approach',
      'system', 'framework', 'technique', 'performance', 'accuracy',
      'natural', 'language', 'processing', 'computer', 'vision',
      'reinforcement', 'quantum', 'computing', 'bioinformatics',
      'security', 'privacy', 'distributed', 'cloud', 'edge'
    ];
    
    for (const word of academicWords) {
      this.vocabulary.add(word);
      const vector = Array.from({length: this.dimensions}, () => Math.random() * 2 - 1);
      const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
      this.wordVectors.set(word, vector.map(v => v / magnitude));
    }
  }
  
  async isAvailable(): Promise<boolean> {
    return true; // Always available
  }
  
  async embedBatch(texts: string[]): Promise<number[][]> {
    const embeddings: number[][] = [];
    
    for (const text of texts) {
      const words = text.toLowerCase().split(/\W+/).filter(w => w.length > 2);
      const vectors: number[][] = [];
      
      for (const word of words) {
        if (this.wordVectors.has(word)) {
          vectors.push(this.wordVectors.get(word)!);
        }
      }
      
      if (vectors.length === 0) {
        embeddings.push(new Array(this.dimensions).fill(0));
      } else {
        const result = new Array(this.dimensions).fill(0);
        for (const vector of vectors) {
          for (let i = 0; i < this.dimensions; i++) {
            result[i] += vector[i];
          }
        }
        for (let i = 0; i < this.dimensions; i++) {
          result[i] /= vectors.length;
        }
        embeddings.push(this.normalizeVector(result));
      }
    }
    
    return embeddings;
  }
  
  cosineSimilarity(a: number[], b: number[]): number {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    
    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}

// Main embedding service
export class EmbeddingService {
  private provider: EmbeddingProvider;
  private options: EmbeddingServiceOptions;
  
  constructor(options: EmbeddingServiceOptions) {
    this.options = options;
    this.provider = this.createProvider(options);
  }
  
  private createProvider(options: EmbeddingServiceOptions): EmbeddingProvider {
    switch (options.provider) {
      case 'sentence-transformers':
        return new SentenceTransformersProvider(
          options.modelName,
          options.dimensions
        );
        
      case 'openai':
        if (!options.apiKey) {
          console.warn('No OpenAI API key provided, falling back to mock provider');
          return new MockEmbeddingProvider();
        }
        return new OpenAICompatibleProvider(
          options.apiKey,
          options.baseUrl,
          options.modelName,
          options.dimensions
        );
        
      case 'mock':
      default:
        return new MockEmbeddingProvider();
    }
  }
  
  async initialize(): Promise<void> {
    const available = await this.provider.isAvailable();
    if (!available) {
      console.warn(`Embedding provider ${this.provider.name} is not available, falling back to mock`);
      this.provider = new MockEmbeddingProvider();
    }
    
    console.log(`Embedding service initialized with provider: ${this.provider.name}`);
    console.log(`  Dimensions: ${this.provider.dimensions}`);
    console.log(`  Model: ${this.options.modelName || 'default'}`);
  }
  
  async embed(text: string): Promise<number[]> {
    return this.provider.embed(text);
  }
  
  async embedBatch(texts: string[]): Promise<number[][]> {
    return this.provider.embedBatch(texts);
  }
  
  getProviderName(): string {
    return this.provider.name;
  }
  
  getDimensions(): number {
    return this.provider.dimensions;
  }
  
  cosineSimilarity(a: number[], b: number[]): number {
    // Use mock provider's implementation if available
    if (this.provider instanceof MockEmbeddingProvider) {
      return (this.provider as MockEmbeddingProvider).cosineSimilarity(a, b);
    }
    
    // Generic cosine similarity calculation
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    
    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
  
  // Factory method for easy creation
  static async create(options: EmbeddingServiceOptions): Promise<EmbeddingService> {
    const service = new EmbeddingService(options);
    await service.initialize();
    return service;
  }
  
  // Helper to choose best available provider
  static async createBestAvailable(options?: Partial<EmbeddingServiceOptions>): Promise<EmbeddingService> {
    const defaultOptions: EmbeddingServiceOptions = {
      provider: 'sentence-transformers',
      modelName: 'Xenova/all-MiniLM-L6-v2',
      ...options
    };
    
    // Try providers in order of preference
    const providers: EmbeddingServiceOptions[] = [
      { ...defaultOptions, provider: 'sentence-transformers' },
      { ...defaultOptions, provider: 'openai' },
      { ...defaultOptions, provider: 'mock' }
    ];
    
    for (const providerOptions of providers) {
      try {
        const service = new EmbeddingService(providerOptions);
        const available = await service.provider.isAvailable();
        if (available) {
          console.log(`Using embedding provider: ${service.getProviderName()}`);
          return service;
        }
      } catch (error) {
        console.warn(`Provider ${providerOptions.provider} not available:`, error);
      }
    }
    
    throw new Error('No embedding providers available');
  }
}

// Export singleton instance for easy access
let globalEmbeddingService: EmbeddingService | null = null;

export async function getEmbeddingService(
  options?: EmbeddingServiceOptions
): Promise<EmbeddingService> {
  if (!globalEmbeddingService) {
    const defaultOptions: EmbeddingServiceOptions = {
      provider: (process.env.EMBEDDING_PROVIDER as any) || 'sentence-transformers',
      modelName: process.env.EMBEDDING_MODEL || 'Xenova/all-MiniLM-L6-v2',
      apiKey: process.env.OPENAI_API_KEY || process.env.EMBEDDING_API_KEY,
      baseUrl: process.env.OPENAI_BASE_URL || process.env.EMBEDDING_BASE_URL,
      dimensions: process.env.EMBEDDING_DIMENSIONS ? parseInt(process.env.EMBEDDING_DIMENSIONS) : undefined,
      maxLength: process.env.EMBEDDING_MAX_LENGTH ? parseInt(process.env.EMBEDDING_MAX_LENGTH) : undefined,
      batchSize: process.env.EMBEDDING_BATCH_SIZE ? parseInt(process.env.EMBEDDING_BATCH_SIZE) : undefined
    };
    
    const finalOptions = options || defaultOptions;
    globalEmbeddingService = await EmbeddingService.createBestAvailable(finalOptions);
  }
  
  return globalEmbeddingService;
}