// tests/mock-service.test.ts
import { MockLiteratureService } from '../src/services/mock-literature-service';

describe('MockLiteratureService', () => {
  let service: MockLiteratureService;

  beforeEach(() => {
    service = new MockLiteratureService();
  });

  test('should initialize with mock data', async () => {
    // Test getting a specific record
    const record = await service.getById('lit-001');
    expect(record).toBeDefined();
    expect(record?.id).toBe('lit-001');
    expect(record?.title).toBeDefined();
    expect(record?.authors).toBeInstanceOf(Array);
  });

  test('should search for literature', async () => {
    const results = await service.search('machine learning', { limit: 5 });
    
    expect(results).toBeInstanceOf(Array);
    expect(results.length).toBeLessThanOrEqual(5);
    
    if (results.length > 0) {
      const firstResult = results[0];
      expect(firstResult.record).toBeDefined();
      expect(firstResult.score).toBeGreaterThan(0);
      expect(firstResult.explanation).toBeDefined();
    }
  });

  test('should respect limit parameter', async () => {
    const results = await service.search('learning', { limit: 3 });
    expect(results.length).toBeLessThanOrEqual(3);
  });

  test('should apply minScore filter', async () => {
    const results = await service.search('quantum computing', { minScore: 0.8 });
    
    if (results.length > 0) {
      results.forEach(result => {
        expect(result.score).toBeGreaterThanOrEqual(0.8);
      });
    }
  });

  test('should handle empty results gracefully', async () => {
    const results = await service.search('nonexistentkeywordxyz', { limit: 5 });
    expect(results).toBeInstanceOf(Array);
    // Might be empty or have low-score results
  });

  test('should perform batch search', async () => {
    const queries = ['machine learning', 'natural language processing'];
    const results = await service.batchSearch(queries, { limit: 2 });
    
    expect(results).toBeInstanceOf(Array);
    expect(results.length).toBe(2);
    
    results.forEach((queryResults, index) => {
      expect(queryResults.length).toBeLessThanOrEqual(2);
      if (queryResults.length > 0) {
        expect(queryResults[0].explanation).toBeDefined();
      }
    });
  });
});