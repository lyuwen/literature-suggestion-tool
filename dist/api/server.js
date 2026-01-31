"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LiteratureApiServer = void 0;
// src/api/server.ts
const express_1 = __importDefault(require("express"));
const mock_literature_service_1 = require("../services/mock-literature-service");
const semantic_search_service_1 = require("../services/semantic-search-service");
class LiteratureApiServer {
    constructor(service = new mock_literature_service_1.MockLiteratureService()) {
        this.app = (0, express_1.default)();
        this.literatureService = service;
        this.setupMiddleware();
        this.setupRoutes();
    }
    setupMiddleware() {
        this.app.use(express_1.default.json());
        this.app.use(express_1.default.urlencoded({ extended: true }));
        // CORS for development
        this.app.use((req, res, next) => {
            res.header('Access-Control-Allow-Origin', '*');
            res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
            res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
            next();
        });
    }
    setupRoutes() {
        // Health check
        this.app.get('/health', (req, res) => {
            res.json({ status: 'healthy', timestamp: new Date().toISOString() });
        });
        // Search endpoint
        this.app.post('/api/v1/search', async (req, res) => {
            try {
                const { query, limit = 10, minScore = 0.3 } = req.body;
                if (!query || typeof query !== 'string') {
                    return res.status(400).json({
                        error: 'Query parameter is required and must be a string'
                    });
                }
                const results = await this.literatureService.search(query, {
                    limit: Math.min(limit, 50), // Cap at 50 for performance
                    minScore
                });
                res.json({
                    query,
                    totalResults: results.length,
                    results: results.map(result => ({
                        id: result.record.id,
                        title: result.record.title,
                        authors: result.record.authors,
                        venue: result.record.venue,
                        publicationDate: result.record.publicationDate,
                        score: result.score,
                        explanation: result.explanation,
                        citationCount: result.record.citationCount,
                        preview: {
                            abstract: result.record.abstract.substring(0, 200) + '...',
                            keywords: result.record.keywords
                        }
                    }))
                });
            }
            catch (error) {
                console.error('Search error:', error);
                res.status(500).json({ error: 'Internal server error' });
            }
        });
        // Get literature by ID
        this.app.get('/api/v1/literature/:id', async (req, res) => {
            try {
                const { id } = req.params;
                const literature = await this.literatureService.getById(id);
                if (!literature) {
                    return res.status(404).json({ error: 'Literature not found' });
                }
                res.json({
                    id: literature.id,
                    title: literature.title,
                    authors: literature.authors,
                    abstract: literature.abstract,
                    publicationDate: literature.publicationDate,
                    venue: literature.venue,
                    keywords: literature.keywords,
                    citationCount: literature.citationCount,
                    pdfUrl: literature.pdfUrl
                });
            }
            catch (error) {
                console.error('Get literature error:', error);
                res.status(500).json({ error: 'Internal server error' });
            }
        });
        // Batch search endpoint
        this.app.post('/api/v1/batch-search', async (req, res) => {
            try {
                const { queries, limit = 5, minScore = 0.3 } = req.body;
                if (!Array.isArray(queries) || queries.length === 0) {
                    return res.status(400).json({
                        error: 'Queries parameter is required and must be a non-empty array'
                    });
                }
                // Limit batch size for performance
                const limitedQueries = queries.slice(0, 10);
                const results = await this.literatureService.batchSearch(limitedQueries, {
                    limit: Math.min(limit, 20),
                    minScore
                });
                res.json({
                    totalQueries: limitedQueries.length,
                    results: limitedQueries.map((query, index) => ({
                        query,
                        results: results[index].map(result => ({
                            id: result.record.id,
                            title: result.record.title,
                            authors: result.record.authors,
                            venue: result.record.venue,
                            score: result.score,
                            explanation: result.explanation
                        }))
                    }))
                });
            }
            catch (error) {
                console.error('Batch search error:', error);
                res.status(500).json({ error: 'Internal server error' });
            }
        });
        // Error handling
        this.app.use((req, res) => {
            res.status(404).json({ error: 'Endpoint not found' });
        });
        this.app.use((error, req, res, next) => {
            console.error('Unhandled error:', error);
            res.status(500).json({ error: 'Internal server error' });
        });
    }
    start(port = 3000) {
        this.app.listen(port, () => {
            console.log(`Literature Suggestion API server running on port ${port}`);
            console.log(`Health check: http://localhost:${port}/health`);
            console.log(`Search endpoint: POST http://localhost:${port}/api/v1/search`);
        });
    }
    getApp() {
        return this.app;
    }
}
exports.LiteratureApiServer = LiteratureApiServer;
// Example usage
if (require.main === module) {
    // Choose which service to use
    const useSemanticSearch = process.env.USE_SEMANTIC === 'true';
    let service;
    if (useSemanticSearch) {
        const mockService = new mock_literature_service_1.MockLiteratureService();
        // Get the mock data to initialize semantic search
        const mockData = mockService.literatureDatabase;
        service = new semantic_search_service_1.SemanticSearchService(mockData);
    }
    else {
        service = new mock_literature_service_1.MockLiteratureService();
    }
    const server = new LiteratureApiServer(service);
    const port = parseInt(process.env.PORT || '3000', 10);
    server.start(port);
}
//# sourceMappingURL=server.js.map