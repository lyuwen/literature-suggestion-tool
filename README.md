# Literature Suggestion Tool

A tool to suggest relevant academic literature references when writing papers. This project implements semantic search for literature recommendations with a clean API and web interface.

## Features

✅ **Core Functionality**
- Semantic search for literature based on text input
- Mock database with 50 realistic academic papers
- RESTful API with proper error handling
- Batch query processing
- Literature metadata retrieval

✅ **Search Types**
- **Mock Service**: Keyword-based matching with scoring
- **Semantic Service**: Text embedding-based similarity search
- **Batch Search**: Process multiple queries efficiently

✅ **Web Interface**
- Modern, responsive UI
- Real-time search with results display
- Batch search support
- Literature details modal
- Pre-filled examples for testing

## Project Structure

```
literature-suggestion-tool/
├── src/
│   ├── interfaces/
│   │   └── literature-service.ts     # Core service interfaces
│   ├── services/
│   │   ├── mock-literature-service.ts # Mock implementation
│   │   └── semantic-search-service.ts # Semantic search with embeddings
│   └── api/
│       └── server.ts                  # Express.js REST API
├── tests/                            # Test files
├── dist/                             # Compiled TypeScript
├── web-interface.html                # Web UI
├── demonstration.js                  # Comprehensive demo script
├── quick-test.js                     # Quick verification script
├── literature-tool-design.md         # Initial design document
├── advanced-stateful-plan.md         # Roadmap for advanced features
├── package.json                      # Dependencies
└── tsconfig.json                     # TypeScript configuration
```

## Quick Start

### 1. Installation
```bash
cd literature-suggestion-tool
npm install
```

### 2. Compile TypeScript
```bash
npx tsc
```

### 3. Start the Server
```bash
# Mock service (keyword-based)
npm start

# Semantic search service
npm run start:semantic
```

Server runs on `http://localhost:3000`

## API Endpoints

### Health Check
```bash
GET /health
```

### Search Literature
```bash
POST /api/v1/search
{
  "query": "machine learning deep neural networks",
  "limit": 10
}
```

### Batch Search
```bash
POST /api/v1/batch-search
{
  "queries": ["machine learning", "computer vision", "nlp"],
  "limit": 5
}
```

### Get Literature Details
```bash
GET /api/v1/literature/:id
```

## Testing

### Quick Test
```bash
node quick-test.js
```

### Full Demonstration
```bash
node demonstration.js
```

### Web Interface
Open `web-interface.html` in your browser.

## Advanced Features Plan

See `advanced-stateful-plan.md` for the complete roadmap including:

1. **Session Management** - Context-aware search with user sessions
2. **Query Refinement** - Automatic query expansion based on context
3. **Collaborative Filtering** - Recommendations based on user behavior
4. **Real Embedding Models** - Integration with OpenAI/SentenceTransformers ✅ **IMPLEMENTED**
5. **Database Integration** - PostgreSQL with pgvector for production

## Development

### Building
```bash
npx tsc
```

### Running Tests
```bash
# Currently using manual tests
node quick-test.js
node demonstration.js
```

### Adding New Features
1. Extend interfaces in `src/interfaces/literature-service.ts`
2. Implement new services following existing patterns
3. Add API endpoints in `src/api/server.ts`
4. Update web interface as needed

## Dependencies

- **Express.js**: Web server framework
- **TypeScript**: Type safety and modern JavaScript features
- **CORS**: Cross-origin resource sharing
- **ts-node**: TypeScript execution environment

## Embedding Options

The tool now supports three embedding providers for semantic search:

### 1. SentenceTransformers (Recommended)
- **Free & local** - No API costs
- **384-768 dimensions** - Good semantic understanding
- **Academic optimized** - Trained on scientific text
- **Usage**: `EMBEDDING_PROVIDER=sentence-transformers`

### 2. OpenAI Embeddings (High Quality)
- **1536 dimensions** - Excellent semantic understanding
- **Best quality** - State-of-the-art embeddings
- **API cost** - ~$0.0001 per 1000 tokens
- **Usage**: `EMBEDDING_PROVIDER=openai OPENAI_API_KEY=sk-...`

### 3. Mock Embeddings (Development)
- **16 dimensions** - Simple but functional
- **No dependencies** - Works out of the box
- **Good for testing** - Validate integration
- **Usage**: `EMBEDDING_PROVIDER=mock`

### Configuration
```bash
# Environment variables
EMBEDDING_PROVIDER=sentence-transformers  # or 'openai' or 'mock'
EMBEDDING_MODEL=Xenova/all-MiniLM-L6-v2   # Model name
EMBEDDING_DIMENSIONS=384                  # Vector dimensions
OPENAI_API_KEY=sk-...                     # For OpenAI provider
```

## Next Steps

1. Implement session management from advanced plan ✅ **COMPLETE**
2. Add Redis for session storage
3. Integrate real embedding models ✅ **COMPLETE**
4. Connect to actual literature databases
5. Build editor integrations (VS Code, Overleaf, etc.)

## License

MIT