// tests/semantic-service.test.ts
import { MockLiteratureService } from '../src/services/mock-literature-service';
import { SemanticSearchService } from '../src/services/semantic-search-service';

describe('SemanticSearchService', () => {
  let mockService: MockLiteratureService;
  let semanticService: SemanticSearchService;

  beforeAll(() => {
    mockService = new MockLiteratureService();
    // Get mock data from the mock service
    const mockData = (mockService as any).literatureDatabase;
    semanticService = new SemanticSearchService(mockData);
  });

  test('should initialize with literature data', async () => {
    const record = await semanticService.getById('lit-001');
    expect(record).toBeDefined();
    expect(record?.id).toBe('lit-001');
  });

  test('should perform semantic search', async () => {
    const results = await semanticService.search('neural networks and deep learning', { limit: 5 });
    
    expect(results).toBeInstanceOf(Array);
    expect(results.length).toBeLessThanOrEqual(5);
    
    if (results.length > 0) {
      const firstResult = results[0];
      expect(firstResult.record).toBeDefined();
      expect(firstResult.score).toBeGreaterThan(0);
      expect(firstResult.score).toBeLessThanOrEqual(1);
      expect(firstResult.explanation).toContain('semantic');
    }
  });

  test('should return different scores for different queries', async () => {
    const results1 = await semanticService.search('machine learning algorithms', { limit: 3 });
    const results2 = await semanticService.search('unrelated topic xyz', { limit: 3 });
    
    // The unrelated query should have lower scores (or no results)
    if (results1.length > 0 && results2.length > 0) {
      const avgScore1 = results1.reduce((sum, r) => sum + r.score, 0) / results1.length;
      const avgScore2 = results2.reduce((sum, r) => sum + r.score, 0) / results2.length;
      expect(avgScore1).toBeGreaterThan(avgScore2);
    }
  });

  test('should perform batch semantic search', async () => {
    const queries = [
      'artificial intelligence',
      'data science methods',
      'computer vision applications'
    ];
    
    const results = await semanticService.batchSearch(queries, { limit: 2 });
    
    expect(results).toBeInstanceOf(Array);
    expect(results.length).toBe(3);
    
    results.forEach((queryResults, index) => {
      expect(queryResults.length).toBeLessThanOrEqual(2);
      if (queryResults.length > 0) {
        expect(queryResults[0].explanation).toContain('semantic');
      }
    });
  });

  test('should add new literature and search it', async () => {
    const newRecord = {
      id: 'test-new-001',
      title: 'Test Paper on Advanced Semantic Search',
      authors: ['Test Author'],
      abstract: 'This paper discusses advanced techniques in semantic search and embedding models.',
      publicationDate: '2024-01-01',
      venue: 'Test Conference',
      keywords: ['semantic search', 'embeddings', 'test'],
      citationCount: 0
    };

    // Add the record
    await (semanticService as any).addLiterature(newRecord);
    
    // Search for it
    const results = await semanticService.search('semantic embedding models', { limit: 5 });
    
    const found = results.some(r => r.record.id === 'test-new-001');
    expect(found).toBe(true);
  });
});