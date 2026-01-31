// src/config/embedding-config.ts
export interface EmbeddingConfig {
  provider: 'sentence-transformers' | 'openai' | 'mock';
  modelName?: string;
  apiKey?: string;
  baseUrl?: string;
  dimensions?: number;
  maxLength?: number;
  batchSize?: number;
  cacheEnabled?: boolean;
  cacheTTL?: number; // Time to live in seconds
}

export const defaultEmbeddingConfig: EmbeddingConfig = {
  provider: 'sentence-transformers',
  modelName: 'Xenova/all-MiniLM-L6-v2',
  dimensions: 384,
  maxLength: 512,
  batchSize: 10,
  cacheEnabled: true,
  cacheTTL: 3600 // 1 hour
};

export const openAIConfig: EmbeddingConfig = {
  provider: 'openai',
  modelName: 'text-embedding-3-small',
  dimensions: 1536,
  maxLength: 8192,
  batchSize: 20,
  cacheEnabled: true,
  cacheTTL: 3600
};

export const mockEmbeddingConfig: EmbeddingConfig = {
  provider: 'mock',
  dimensions: 16,
  maxLength: 512,
  batchSize: 50,
  cacheEnabled: false
};

// Load configuration from environment variables
export function loadEmbeddingConfig(): EmbeddingConfig {
  const provider = (process.env.EMBEDDING_PROVIDER || 'sentence-transformers') as 'sentence-transformers' | 'openai' | 'mock';
  
  let config: EmbeddingConfig;
  
  switch (provider) {
    case 'openai':
      config = {
        ...openAIConfig,
        apiKey: process.env.OPENAI_API_KEY || process.env.EMBEDDING_API_KEY,
        baseUrl: process.env.OPENAI_BASE_URL || process.env.EMBEDDING_BASE_URL || openAIConfig.baseUrl,
        modelName: process.env.EMBEDDING_MODEL || openAIConfig.modelName
      };
      break;
      
    case 'sentence-transformers':
      config = {
        ...defaultEmbeddingConfig,
        modelName: process.env.EMBEDDING_MODEL || defaultEmbeddingConfig.modelName,
        dimensions: process.env.EMBEDDING_DIMENSIONS 
          ? parseInt(process.env.EMBEDDING_DIMENSIONS)
          : defaultEmbeddingConfig.dimensions
      };
      break;
      
    case 'mock':
    default:
      config = { ...mockEmbeddingConfig };
      break;
  }
  
  // Override with environment variables if provided
  if (process.env.EMBEDDING_MAX_LENGTH) {
    config.maxLength = parseInt(process.env.EMBEDDING_MAX_LENGTH);
  }
  
  if (process.env.EMBEDDING_BATCH_SIZE) {
    config.batchSize = parseInt(process.env.EMBEDDING_BATCH_SIZE);
  }
  
  if (process.env.EMBEDDING_CACHE_ENABLED) {
    config.cacheEnabled = process.env.EMBEDDING_CACHE_ENABLED === 'true';
  }
  
  if (process.env.EMBEDDING_CACHE_TTL) {
    config.cacheTTL = parseInt(process.env.EMBEDDING_CACHE_TTL);
  }
  
  return config;
}

// Helper to validate configuration
export function validateEmbeddingConfig(config: EmbeddingConfig): string[] {
  const errors: string[] = [];
  
  if (!['sentence-transformers', 'openai', 'mock'].includes(config.provider)) {
    errors.push(`Invalid embedding provider: ${config.provider}`);
  }
  
  if (config.provider === 'openai' && !config.apiKey) {
    errors.push('OpenAI API key is required for openai provider');
  }
  
  if (config.dimensions && config.dimensions <= 0) {
    errors.push(`Invalid embedding dimensions: ${config.dimensions}`);
  }
  
  if (config.maxLength && config.maxLength <= 0) {
    errors.push(`Invalid max length: ${config.maxLength}`);
  }
  
  if (config.batchSize && config.batchSize <= 0) {
    errors.push(`Invalid batch size: ${config.batchSize}`);
  }
  
  return errors;
}

// Generate configuration documentation
export function generateConfigDocumentation(): string {
  return `
# Embedding Configuration

## Environment Variables

### Provider Selection
- \`EMBEDDING_PROVIDER\`: 'sentence-transformers' | 'openai' | 'mock' (default: 'sentence-transformers')

### SentenceTransformers
- \`EMBEDDING_MODEL\`: Model name (default: 'Xenova/all-MiniLM-L6-v2')
- \`EMBEDDING_DIMENSIONS\`: Vector dimensions (default: 384)

### OpenAI
- \`OPENAI_API_KEY\`: API key for OpenAI
- \`OPENAI_BASE_URL\`: Base URL (default: 'https://api.openai.com/v1')
- \`EMBEDDING_MODEL\`: Model name (default: 'text-embedding-3-small')

### General Settings
- \`EMBEDDING_MAX_LENGTH\`: Max text length for embedding (default: 512/8192)
- \`EMBEDDING_BATCH_SIZE\`: Batch size for embedding (default: 10/20)
- \`EMBEDDING_CACHE_ENABLED\': Enable caching (default: true)
- \`EMBEDDING_CACHE_TTL\`: Cache TTL in seconds (default: 3600)

## Example Configurations

### SentenceTransformers (Recommended)
\`\`\`bash
EMBEDDING_PROVIDER=sentence-transformers
EMBEDDING_MODEL=Xenova/all-mpnet-base-v2
EMBEDDING_DIMENSIONS=768
\`\`\`

### OpenAI
\`\`\`bash
EMBEDDING_PROVIDER=openai
OPENAI_API_KEY=sk-...
EMBEDDING_MODEL=text-embedding-3-small
\`\`\`

### Mock (Testing)
\`\`\`bash
EMBEDDING_PROVIDER=mock
\`\`\`
`;
}