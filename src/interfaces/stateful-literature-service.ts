// src/interfaces/stateful-literature-service.ts
import { LiteratureService, SearchOptions, SearchResult } from './literature-service';
import { 
  SearchSession, 
  SessionCreationOptions, 
  SessionSearchOptions, 
  SessionFeedback,
  SessionStats,
  UserPreferences,
  SessionCache,
  SessionInsights,
  CacheStats
} from './session-types';

export interface StatefulLiteratureService extends LiteratureService {
  // Session Management
  /**
   * Create a new search session
   * @param options Session creation options
   * @returns Session ID for tracking context
   */
  createSession(options?: SessionCreationOptions): Promise<string>;
  
  /**
   * Get session details
   * @param sessionId Session identifier
   * @returns Full session information
   */
  getSession(sessionId: string): Promise<SearchSession | null>;
  
  /**
   * Update session context
   * @param sessionId Session identifier
   * @param updates Partial session context to update
   */
  updateSession(sessionId: string, updates: Partial<SearchSession>): Promise<void>;
  
  /**
   * Close a session and save its context
   * @param sessionId Session identifier
   * @param saveContext Whether to save session context for future use
   */
  closeSession(sessionId: string, saveContext?: boolean): Promise<void>;
  
  /**
   * List active sessions for a user
   * @param userId User identifier (optional)
   * @returns Array of active sessions
   */
  listSessions(userId?: string): Promise<SearchSession[]>;
  
  // Context-Aware Search
  /**
   * Search within a session (context-aware)
   * @param sessionId Session identifier
   * @param query Text input
   * @param options Search configuration options
   * @returns Search results with session context
   */
  searchInSession(sessionId: string, query: string, options?: SessionSearchOptions): Promise<SearchResult[]>;
  
  /**
   * Refine search based on session context
   * @param sessionId Session identifier
   * @param originalQuery Original search query
   * @returns Refined query with context-aware improvements
   */
  refineQuery(sessionId: string, originalQuery: string): Promise<string>;
  
  /**
   * Get personalized recommendations for a session
   * @param sessionId Session identifier
   * @param limit Maximum number of recommendations
   * @returns Personalized literature recommendations
   */
  getRecommendations(sessionId: string, limit?: number): Promise<SearchResult[]>;
  
  /**
   * Get similar papers to those in session history
   * @param sessionId Session identifier
   * @param basedOn Literature IDs to base similarity on
   * @param limit Maximum number of results
   */
  getSimilarInSession(sessionId: string, basedOn: string[], limit?: number): Promise<SearchResult[]>;
  
  // Feedback and Learning
  /**
   * Provide feedback on search results (for improving suggestions)
   * @param sessionId Session identifier
   * @param feedback Feedback on literature relevance
   */
  provideFeedback(sessionId: string, feedback: SessionFeedback): Promise<void>;
  
  /**
   * Batch provide feedback
   * @param sessionId Session identifier
   * @param feedbacks Array of feedback entries
   */
  provideBatchFeedback(sessionId: string, feedbacks: SessionFeedback[]): Promise<void>;
  
  /**
   * Update user preferences based on feedback
   * @param sessionId Session identifier
   * @param preferences Updated preferences
   */
  updatePreferences(sessionId: string, preferences: Partial<UserPreferences>): Promise<void>;
  
  // Analytics and Insights
  /**
   * Get session statistics
   * @param sessionId Session identifier
   * @returns Session usage statistics
   */
  getSessionStats(sessionId: string): Promise<SessionStats>;
  
  /**
   * Get insights from session activity
   * @param sessionId Session identifier
   * @returns Analysis of session patterns
   */
  getSessionInsights(sessionId: string): Promise<SessionInsights>;
  
  /**
   * Export session data
   * @param sessionId Session identifier
   * @param format Export format
   */
  exportSession(sessionId: string, format?: 'json' | 'csv' | 'bibtex'): Promise<any>;
  
  // Cache Management
  /**
   * Get session cache information
   * @param sessionId Session identifier
   * @returns Cache statistics
   */
  getCacheStats(sessionId: string): Promise<CacheStats>;
  
  /**
   * Clear session cache
   * @param sessionId Session identifier
   */
  clearCache(sessionId: string): Promise<void>;
  
  /**
   * Pre-warm cache with likely queries
   * @param sessionId Session identifier
   * @param queries Array of queries to pre-cache
   */
  prewarmCache(sessionId: string, queries: string[]): Promise<void>;
}

// Factory interface for creating stateful services
export interface StatefulLiteratureServiceFactory {
  createService(baseService: LiteratureService, options?: StatefulServiceOptions): StatefulLiteratureService;
}

export interface StatefulServiceOptions {
  sessionTimeoutMs?: number;
  cacheSize?: number;
  persistence?: 'memory' | 'redis' | 'database';
  enableQueryRefinement?: boolean;
  enableCollaborativeFiltering?: boolean;
  enablePersonalization?: boolean;
}