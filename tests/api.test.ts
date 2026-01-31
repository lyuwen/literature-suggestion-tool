// tests/api.test.ts
import * as request from 'supertest';
import { LiteratureApiServer } from '../src/api/server';
import { MockLiteratureService } from '../src/services/mock-literature-service';

describe('Literature API', () => {
  let server: LiteratureApiServer;
  let app: any;

  beforeAll(() => {
    const service = new MockLiteratureService();
    server = new LiteratureApiServer(service);
    app = server.getApp();
  });

  test('GET /health should return healthy status', async () => {
    const response = await request(app).get('/health');
    
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('healthy');
    expect(response.body.timestamp).toBeDefined();
  });

  test('POST /api/v1/search should return literature results', async () => {
    const response = await request(app)
      .post('/api/v1/search')
      .send({
        query: 'machine learning',
        limit: 3
      });
    
    expect(response.status).toBe(200);
    expect(response.body.query).toBe('machine learning');
    expect(response.body.totalResults).toBeLessThanOrEqual(3);
    expect(response.body.results).toBeInstanceOf(Array);
    
    if (response.body.results.length > 0) {
      const firstResult = response.body.results[0];
      expect(firstResult.id).toBeDefined();
      expect(firstResult.title).toBeDefined();
      expect(firstResult.score).toBeDefined();
      expect(firstResult.explanation).toBeDefined();
      expect(firstResult.preview).toBeDefined();
    }
  });

  test('POST /api/v1/search should validate query parameter', async () => {
    const response = await request(app)
      .post('/api/v1/search')
      .send({ limit: 5 });
    
    expect(response.status).toBe(400);
    expect(response.body.error).toContain('Query parameter is required');
  });

  test('POST /api/v1/search should cap limit at 50', async () => {
    const response = await request(app)
      .post('/api/v1/search')
      .send({
        query: 'test',
        limit: 100
      });
    
    expect(response.status).toBe(200);
    expect(response.body.results.length).toBeLessThanOrEqual(50);
  });

  test('GET /api/v1/literature/:id should return literature details', async () => {
    // First get an ID from search
    const searchResponse = await request(app)
      .post('/api/v1/search')
      .send({ query: 'machine', limit: 1 });
    
    if (searchResponse.body.results.length > 0) {
      const literatureId = searchResponse.body.results[0].id;
      
      const response = await request(app)
        .get(`/api/v1/literature/${literatureId}`);
      
      expect(response.status).toBe(200);
      expect(response.body.id).toBe(literatureId);
      expect(response.body.title).toBeDefined();
      expect(response.body.abstract).toBeDefined();
      expect(response.body.authors).toBeInstanceOf(Array);
      expect(response.body.keywords).toBeInstanceOf(Array);
    }
  });

  test('GET /api/v1/literature/:id should return 404 for non-existent ID', async () => {
    const response = await request(app)
      .get('/api/v1/literature/nonexistent-id-123');
    
    expect(response.status).toBe(404);
    expect(response.body.error).toContain('not found');
  });

  test('POST /api/v1/batch-search should handle multiple queries', async () => {
    const response = await request(app)
      .post('/api/v1/batch-search')
      .send({
        queries: ['ai', 'ml', 'nlp'],
        limit: 2
      });
    
    expect(response.status).toBe(200);
    expect(response.body.totalQueries).toBe(3);
    expect(response.body.results).toBeInstanceOf(Array);
    expect(response.body.results.length).toBe(3);
    
    response.body.results.forEach((result: any, index: number) => {
      expect(result.query).toBeDefined();
      expect(result.results).toBeInstanceOf(Array);
      expect(result.results.length).toBeLessThanOrEqual(2);
    });
  });

  test('POST /api/v1/batch-search should validate queries array', async () => {
    const response = await request(app)
      .post('/api/v1/batch-search')
      .send({ queries: [] });
    
    expect(response.status).toBe(400);
    expect(response.body.error).toContain('non-empty array');
  });

  test('POST /api/v1/batch-search should limit to 10 queries', async () => {
    const queries = Array.from({ length: 15 }, (_, i) => `query${i}`);
    
    const response = await request(app)
      .post('/api/v1/batch-search')
      .send({ queries });
    
    expect(response.status).toBe(200);
    expect(response.body.totalQueries).toBe(10);
  });

  test('should return 404 for unknown endpoints', async () => {
    const response = await request(app).get('/nonexistent-endpoint');
    expect(response.status).toBe(404);
    expect(response.body.error).toBeDefined();
  });
});