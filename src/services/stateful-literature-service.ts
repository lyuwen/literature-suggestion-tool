// src/services/stateful-literature-service.ts
import { LiteratureService, SearchOptions, SearchResult } from '../interfaces/literature-service';
import { 
  StatefulLiteratureService
} from '../interfaces/stateful-literature-service';
import { 
  SessionCreationOptions, 
  SessionSearchOptions,
  SessionFeedback,
  SessionStats,
  SessionInsights,
  CacheStats,
  UserPreferences
} from '../interfaces/session-types';
import { 
  SearchSession,
  SearchHistoryEntry
} from '../interfaces/session-types';
import { SessionManager } from './session-manager';

export class StatefulLiteratureServiceImpl implements StatefulLiteratureService {
  private baseService: LiteratureService;
  private sessionManager: SessionManager;
  
  constructor(baseService: LiteratureService) {
    this.baseService = baseService;
    this.sessionManager = new SessionManager();
  }
  
  // Core LiteratureService implementation (delegated to base service)
  async search(query: string, options?: SearchOptions): Promise<SearchResult[]> {
    return this.baseService.search(query, options);
  }
  
  async getById(id: string): Promise<any> {
    return this.baseService.getById(id);
  }
  
  async batchSearch(queries: string[], options?: SearchOptions): Promise<SearchResult[][]> {
    return this.baseService.batchSearch(queries, options);
  }
  
  // Session Management
  async createSession(options?: SessionCreationOptions): Promise<string> {
    return this.sessionManager.createSession(options);
  }
  
  async getSession(sessionId: string): Promise<SearchSession | null> {
    return this.sessionManager.getSession(sessionId);
  }
  
  async updateSession(sessionId: string, updates: Partial<SearchSession>): Promise<void> {
    return this.sessionManager.updateSession(sessionId, updates);
  }
  
  async closeSession(sessionId: string, saveContext: boolean = true): Promise<void> {
    return this.sessionManager.closeSession(sessionId, saveContext);
  }
  
  async listSessions(userId?: string): Promise<SearchSession[]> {
    return this.sessionManager.listSessions(userId);
  }
  
  // Context-Aware Search
  async searchInSession(
    sessionId: string, 
    query: string, 
    options?: SessionSearchOptions
  ): Promise<SearchResult[]> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    
    const useCache = options?.useCache ?? true;
    const useContext = options?.useContext ?? true;
    const refineQueryFlag = options?.refineQuery ?? true;
    
    // Try cache first if enabled
    if (useCache) {
      const cached = await this.sessionManager.getCachedQuery(sessionId, query);
      if (cached) {
        console.log(`Cache hit for query: "${query}" in session ${sessionId}`);
        
        // Return cached results (convert to SearchResult format)
        const results = await Promise.all(
          cached.results.map(async ref => {
            const record = await this.sessionManager.getCachedLiterature(sessionId, ref.literatureId) ||
                          await this.getById(ref.literatureId);
            return {
              record,
              score: ref.score,
              explanation: `Cached result from previous search (score: ${ref.score.toFixed(3)})`
            };
          })
        );
        
        // Add to history
        await this.sessionManager.addSearchHistory(sessionId, query, results);
        return results;
      }
    }
    
    // Refine query based on context if enabled
    let finalQuery = query;
    if (refineQueryFlag && useContext) {
      finalQuery = await this.refineQuery(sessionId, query);
      console.log(`Refined query: "${query}" -> "${finalQuery}"`);
    }
    
    // Perform search with context-aware options
    const searchOptions: SearchOptions = {
      limit: options?.limit || 10,
      minScore: options?.minScore || 0.3
    };
    
    let results = await this.baseService.search(finalQuery, searchOptions);
    
    // Apply context-aware ranking if enabled
    if (useContext) {
      results = await this.applyContextRanking(sessionId, results);
    }
    
    // Cache results
    if (useCache) {
      try {
        // Try to get embedding for caching (but don't fail if it doesn't work)
        const embedding = await this.getQueryEmbedding(finalQuery);
        await this.sessionManager.cacheQuery(sessionId, query, embedding, results);
      } catch (error) {
        console.warn('Failed to embed query for caching:', error);
        // Cache without embedding
        const mockEmbedding = this.simulateEmbedding(finalQuery);
        await this.sessionManager.cacheQuery(sessionId, query, mockEmbedding, results);
      }
    }
    
    // Add to history
    await this.sessionManager.addSearchHistory(sessionId, query, results);
    
    return results;
  }
  
  async refineQuery(sessionId: string, originalQuery: string): Promise<string> {
    const session = await this.getSession(sessionId);
    if (!session) return originalQuery;
    
    const { context, preferences } = session;
    
    // Simple query refinement based on session context
    let refinedQuery = originalQuery;
    
    // Add preferred venues if mentioned in preferences
    if (preferences.preferredVenues.length > 0) {
      const venueTerms = preferences.preferredVenues.join(' OR ');
      refinedQuery += ` venue:(${venueTerms})`;
    }
    
    // Add excluded papers as negative terms
    if (context.excludedPapers.length > 0) {
      // In a real implementation, we'd look up titles/keywords of excluded papers
      refinedQuery += ' -excluded';
    }
    
    // Add related fields from context
    if (context.relatedFields.length > 0 && !this.containsTerms(originalQuery, context.relatedFields)) {
      const additionalFields = context.relatedFields
        .filter(field => !this.containsTerm(originalQuery, field))
        .slice(0, 2);
      if (additionalFields.length > 0) {
        refinedQuery += ` ${additionalFields.join(' ')}`;
      }
    }
    
    return refinedQuery.trim();
  }
  
  async getRecommendations(sessionId: string, limit: number = 10): Promise<SearchResult[]> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    
    const { context, history } = session;
    
    // If no history, return empty
    if (history.length === 0) {
      return [];
    }
    
    // Get preferred papers from context
    const preferredPapers = context.preferredPapers;
    if (preferredPapers.length === 0) {
      return [];
    }
    
    // Get similar papers to preferred ones
    return this.getSimilarInSession(sessionId, preferredPapers, limit);
  }
  
  async getSimilarInSession(sessionId: string, basedOn: string[], limit: number = 10): Promise<SearchResult[]> {
    // For each paper in basedOn, find similar papers
    const allResults: SearchResult[] = [];
    
    for (const paperId of basedOn.slice(0, 3)) { // Limit to 3 papers for performance
      try {
        const paper = await this.getById(paperId);
        if (paper) {
          // Use paper title + abstract as query
          const query = `${paper.title} ${paper.keywords?.join(' ') || ''}`;
          const similar = await this.search(query, { limit: Math.ceil(limit / basedOn.length) });
          
          // Filter out the original paper and already included papers
          const newResults = similar.filter(result => 
            result.record.id !== paperId && 
            !allResults.some(r => r.record.id === result.record.id)
          );
          
          allResults.push(...newResults);
        }
      } catch (error) {
        console.warn(`Failed to find similar papers for ${paperId}:`, error);
      }
    }
    
    // Sort by score and limit
    return allResults
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(result => ({
        ...result,
        explanation: `Similar to papers you've shown interest in`
      }));
  }
  
  // Feedback and Learning
  async provideFeedback(sessionId: string, feedback: SessionFeedback): Promise<void> {
    return this.sessionManager.addFeedback(sessionId, feedback);
  }
  
  async provideBatchFeedback(sessionId: string, feedbacks: SessionFeedback[]): Promise<void> {
    for (const feedback of feedbacks) {
      await this.provideFeedback(sessionId, feedback);
    }
  }
  
  async updatePreferences(sessionId: string, preferences: Partial<UserPreferences>): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    
    // Merge preferences
    session.preferences = {
      ...session.preferences,
      ...preferences
    };
    
    await this.updateSession(sessionId, { preferences: session.preferences });
  }
  
  // Analytics and Insights
  async getSessionStats(sessionId: string): Promise<SessionStats> {
    return this.sessionManager.getSessionStats(sessionId);
  }
  
  async getSessionInsights(sessionId: string): Promise<SessionInsights> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    
    const { context, history } = session;
    
    // Extract common themes from search history
    const allQueries = history.map(entry => entry.query);
    const commonThemes = this.extractCommonThemes(allQueries);
    
    // Analyze research gaps (papers not found in successful searches)
    const successfulPapers = context.preferredPapers;
    const researchGaps = this.identifyResearchGaps(history, successfulPapers);
    
    // Generate suggested keywords
    const suggestedKeywords = this.generateSuggestedKeywords(allQueries, context.relatedFields);
    
    // Analyze citation patterns (simplified)
    const mostCitedPapers = successfulPapers.slice(0, 5); // In reality, would check citation counts
    
    // Analyze query evolution
    const queryEvolution = history.map(entry => entry.query);
    const topicDrift = this.calculateTopicDrift(queryEvolution);
    
    return {
      sessionId,
      commonThemes,
      researchGaps,
      suggestedKeywords,
      relatedFields: context.relatedFields,
      citationPatterns: {
        mostCitedPapers,
        citationClusters: [] // Would require actual citation graph analysis
      },
      timeline: {
        queryEvolution,
        topicDrift
      },
      recommendations: {
        additionalSearches: this.suggestAdditionalSearches(commonThemes, researchGaps),
        potentialReferences: successfulPapers.slice(0, 10),
        relatedWork: this.suggestRelatedWork(commonThemes)
      }
    };
  }
  
  async exportSession(sessionId: string, format: 'json' | 'csv' | 'bibtex' = 'json'): Promise<any> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    
    switch (format) {
      case 'json':
        return session;
      
      case 'csv':
        // Convert to CSV format
        const csvLines = [
          'Session ID,Query,Timestamp,Selected Paper,Feedback Count'
        ];
        
        for (const entry of session.history) {
          const feedbackCount = entry.results.filter(r => r.feedback).length;
          csvLines.push(
            `"${sessionId}","${entry.query.replace(/"/g, '""')}",` +
            `"${entry.timestamp.toISOString()}","${entry.selectedResult || ''}",` +
            `"${feedbackCount}"`
          );
        }
        
        return csvLines.join('\n');
      
      case 'bibtex':
        // Generate BibTeX for preferred papers
        const bibtexEntries: string[] = [];
        for (const paperId of session.context.preferredPapers.slice(0, 20)) {
          try {
            const paper = await this.getById(paperId);
            if (paper) {
              bibtexEntries.push(this.generateBibtexEntry(paper));
            }
          } catch (error) {
            console.warn(`Failed to generate BibTeX for ${paperId}:`, error);
          }
        }
        return bibtexEntries.join('\n\n');
      
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }
  
  // Cache Management
  async getCacheStats(sessionId: string): Promise<CacheStats> {
    const cache = this.sessionManager.getSessionCache(sessionId);
    if (!cache) {
      throw new Error(`Cache for session ${sessionId} not found`);
    }
    
    const queryCacheSize = cache.queryCache.size;
    const literatureCacheSize = cache.literatureCache.size;
    const embeddingsCacheSize = cache.embeddingsCache.size;
    
    // Calculate cache hit rate (simplified)
    const totalAccesses = queryCacheSize + literatureCacheSize;
    const cacheHitRate = totalAccesses > 0 ? 0.7 : 0; // Simplified estimation
    
    // Calculate average cache age
    const now = new Date();
    let totalAge = 0;
    let entryCount = 0;
    
    for (const entry of cache.queryCache.values()) {
      totalAge += now.getTime() - entry.timestamp.getTime();
      entryCount++;
    }
    
    for (const entry of cache.literatureCache.values()) {
      totalAge += now.getTime() - entry.lastAccessed.getTime();
      entryCount++;
    }
    
    const avgCacheAgeMs = entryCount > 0 ? totalAge / entryCount : 0;
    
    // Estimate memory usage (simplified)
    const memoryUsage = (queryCacheSize * 100) + (literatureCacheSize * 500); // Bytes estimation
    
    return {
      sessionId,
      queryCacheSize,
      literatureCacheSize,
      embeddingsCacheSize,
      cacheHitRate,
      avgCacheAgeMs,
      memoryUsage
    };
  }
  
  async clearCache(sessionId: string): Promise<void> {
    const cache = this.sessionManager.getSessionCache(sessionId);
    if (cache) {
      cache.queryCache.clear();
      cache.literatureCache.clear();
      cache.embeddingsCache.clear();
      console.log(`Cleared cache for session ${sessionId}`);
    }
  }
  
  async prewarmCache(sessionId: string, queries: string[]): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) return;
    
    console.log(`Pre-warming cache for session ${sessionId} with ${queries.length} queries`);
    
    for (const query of queries.slice(0, 10)) { // Limit to 10 queries
      try {
        const results = await this.search(query, { limit: 5 });
        try {
          // Try to get embedding for caching
          const embedding = await this.getQueryEmbedding(query);
          await this.sessionManager.cacheQuery(sessionId, query, embedding, results);
        } catch (embedError) {
          console.warn(`Failed to embed query "${query}" for pre-warming:`, embedError);
          // Cache with mock embedding
          const mockEmbedding = this.simulateEmbedding(query);
          await this.sessionManager.cacheQuery(sessionId, query, mockEmbedding, results);
        }
      } catch (error) {
        console.warn(`Failed to pre-warm cache for query "${query}":`, error);
      }
    }
  }
  
  // Private helper methods
  private async applyContextRanking(sessionId: string, results: SearchResult[]): Promise<SearchResult[]> {
    const session = await this.getSession(sessionId);
    if (!session) return results;
    
    const { context, preferences } = session;
    
    return results.map(result => {
      let contextScore = result.score;
      const record = result.record;
      
      // Boost papers from preferred authors
      if (preferences.preferredAuthors.length > 0) {
        const authorMatch = record.authors?.some((author: string) =>
          preferences.preferredAuthors.some(pref => 
            author.toLowerCase().includes(pref.toLowerCase())
          )
        );
        if (authorMatch) {
          contextScore *= 1.2;
        }
      }
      
      // Boost papers from preferred venues
      if (preferences.preferredVenues.length > 0) {
        const venueMatch = preferences.preferredVenues.some(venue =>
          record.venue?.toLowerCase().includes(venue.toLowerCase())
        );
        if (venueMatch) {
          contextScore *= 1.15;
        }
      }
      
      // Downweight excluded papers
      if (context.excludedPapers.includes(record.id)) {
        contextScore *= 0.1;
      }
      
      // Boost preferred papers
      if (context.preferredPapers.includes(record.id)) {
        contextScore *= 1.5;
      }
      
      // Apply year preferences
      if (preferences.preferredYears) {
        const pubYear = new Date(record.publicationDate).getFullYear();
        if (preferences.preferredYears.min && pubYear < preferences.preferredYears.min) {
          contextScore *= 0.8;
        }
        if (preferences.preferredYears.max && pubYear > preferences.preferredYears.max) {
          contextScore *= 0.8;
        }
      }
      
      // Apply citation threshold
      if (preferences.citationThreshold && record.citationCount) {
        if (record.citationCount >= preferences.citationThreshold) {
          contextScore *= 1.1;
        } else {
          contextScore *= 0.9;
        }
      }
      
      return {
        ...result,
        score: contextScore,
        explanation: result.explanation + ' (context-aware ranking applied)'
      };
    }).sort((a, b) => b.score - a.score);
  }
  
  private async getQueryEmbedding(text: string): Promise<number[]> {
    // Try to get embedding from the base service if it supports it
    const baseService = this.baseService as any;
    if (baseService.embeddingService && typeof baseService.embeddingService.embed === 'function') {
      try {
        return await baseService.embeddingService.embed(text);
      } catch (error) {
        console.warn('Failed to get embedding from base service:', error);
      }
    }
    
    // Fall back to mock embedding
    return this.simulateEmbedding(text);
  }
  
  private simulateEmbedding(text: string): number[] {
    // Simple simulation - in production, use real embeddings
    const vector = Array.from({ length: 16 }, () => Math.random() * 2 - 1);
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    return magnitude === 0 ? vector : vector.map(v => v / magnitude);
  }
  
  private containsTerm(text: string, term: string): boolean {
    return text.toLowerCase().includes(term.toLowerCase());
  }
  
  private containsTerms(text: string, terms: string[]): boolean {
    return terms.some(term => this.containsTerm(text, term));
  }
  
  private extractCommonThemes(queries: string[]): string[] {
    const words = queries.flatMap(query => 
      query.toLowerCase()
        .split(/\s+/)
        .filter(word => word.length > 4 && !this.isCommonWord(word))
    );
    
    const frequency: Record<string, number> = {};
    for (const word of words) {
      frequency[word] = (frequency[word] || 0) + 1;
    }
    
    return Object.entries(frequency)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word]) => word);
  }
  
  private identifyResearchGaps(history: SearchHistoryEntry[], successfulPapers: string[]): string[] {
    // Simplified gap identification
    const gaps: string[] = [];
    
    // If many searches but few successful papers, might indicate a research gap
    if (history.length > 5 && successfulPapers.length < 3) {
      gaps.push('Limited relevant literature found in this area');
    }
    
    // Check if searches evolved significantly (indicating difficulty finding relevant papers)
    if (history.length >= 3) {
      const firstQuery = history[0].query;
      const lastQuery = history[history.length - 1].query;
      if (this.calculateQuerySimilarity(firstQuery, lastQuery) < 0.3) {
        gaps.push('Search queries evolved significantly, suggesting unclear terminology');
      }
    }
    
    return gaps;
  }
  
  private generateSuggestedKeywords(queries: string[], relatedFields: string[]): string[] {
    const keywords = new Set<string>();
    
    // Add terms from queries
    for (const query of queries) {
      const terms = query.toLowerCase().split(/\s+/).filter(term => term.length > 3);
      terms.forEach(term => keywords.add(term));
    }
    
    // Add related fields
    relatedFields.forEach(field => keywords.add(field));
    
    // Add some common academic terms
    const academicTerms = ['methodology', 'framework', 'algorithm', 'model', 'analysis', 'evaluation'];
    academicTerms.forEach(term => keywords.add(term));
    
    return Array.from(keywords).slice(0, 20);
  }
  
  private calculateTopicDrift(queries: string[]): number {
    if (queries.length < 2) return 0;
    
    // Simple topic drift calculation based on word overlap
    const firstWords = new Set(queries[0].toLowerCase().split(/\s+/));
    const lastWords = new Set(queries[queries.length - 1].toLowerCase().split(/\s+/));
    
    const intersection = new Set([...firstWords].filter(x => lastWords.has(x)));
    const union = new Set([...firstWords, ...lastWords]);
    
    return 1 - (intersection.size / union.size);
  }
  
  private suggestAdditionalSearches(commonThemes: string[], researchGaps: string[]): string[] {
    const suggestions: string[] = [];
    
    // Suggest searches combining common themes
    if (commonThemes.length >= 2) {
      for (let i = 0; i < Math.min(commonThemes.length, 3); i++) {
        for (let j = i + 1; j < Math.min(commonThemes.length, 4); j++) {
          suggestions.push(`${commonThemes[i]} AND ${commonThemes[j]}`);
        }
      }
    }
    
    // Suggest searches for identified gaps
    if (researchGaps.length > 0) {
      suggestions.push('systematic literature review methods');
      suggestions.push('emerging research trends');
    }
    
    return suggestions.slice(0, 5);
  }
  
  private suggestRelatedWork(commonThemes: string[]): string[] {
    if (commonThemes.length === 0) return [];
    
    return [
      `review of ${commonThemes[0]} techniques`,
      `${commonThemes[0]} survey paper`,
      `recent advances in ${commonThemes[0]}`,
      `${commonThemes[0]} applications`,
      `future directions in ${commonThemes[0]} research`
    ];
  }
  
  private generateBibtexEntry(paper: any): string {
    const authors = paper.authors?.join(' and ') || 'Unknown';
    const title = paper.title || 'Untitled';
    const venue = paper.venue || 'Unknown venue';
    const year = new Date(paper.publicationDate).getFullYear() || 'Unknown year';
    
    return `@article{${paper.id},
  author = {${authors}},
  title = {${title}},
  journal = {${venue}},
  year = {${year}},
  note = {Cited ${paper.citationCount || 0} times}
}`;
  }
  
  private calculateQuerySimilarity(query1: string, query2: string): number {
    const words1 = new Set(query1.toLowerCase().split(/\s+/));
    const words2 = new Set(query2.toLowerCase().split(/\s+/));
    
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    
    return union.size === 0 ? 0 : intersection.size / union.size;
  }
  
  private isCommonWord(word: string): boolean {
    const commonWords = new Set([
      'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'what',
      'which', 'their', 'there', 'about', 'would', 'these', 'other', 'into'
    ]);
    return commonWords.has(word);
  }
}