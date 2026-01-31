// src/services/session-manager.ts
import { 
  SearchSession, 
  SessionContext, 
  SearchHistoryEntry, 
  UserPreferences,
  SessionCreationOptions,
  SessionCache,
  QueryCacheEntry,
  CachedLiterature,
  SessionFeedback,
  SessionStats
} from '../interfaces/session-types';

export class SessionManager {
  private sessions: Map<string, SearchSession>;
  private sessionCaches: Map<string, SessionCache>;
  private userSessions: Map<string, string[]>; // userId -> sessionIds
  
  // Session configuration
  private readonly DEFAULT_SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
  private readonly MAX_CACHE_SIZE = 1000;
  private readonly SESSION_CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
  
  constructor() {
    this.sessions = new Map();
    this.sessionCaches = new Map();
    this.userSessions = new Map();
    
    // Start session cleanup timer
    this.startCleanupTimer();
  }
  
  // Session Management
  async createSession(options: SessionCreationOptions = {}): Promise<string> {
    const sessionId = this.generateSessionId();
    const now = new Date();
    
    const session: SearchSession = {
      sessionId,
      userId: options.userId,
      context: this.createInitialContext(options),
      history: [],
      preferences: this.createInitialPreferences(options.initialPreferences),
      createdAt: now,
      lastActivity: now,
      isActive: true
    };
    
    this.sessions.set(sessionId, session);
    
    // Initialize cache
    const cache: SessionCache = {
      sessionId,
      queryCache: new Map(),
      literatureCache: new Map(),
      embeddingsCache: new Map()
    };
    this.sessionCaches.set(sessionId, cache);
    
    // Track user sessions if userId provided
    if (options.userId) {
      const userSessions = this.userSessions.get(options.userId) || [];
      userSessions.push(sessionId);
      this.userSessions.set(options.userId, userSessions);
    }
    
    console.log(`Created new session: ${sessionId} for user: ${options.userId || 'anonymous'}`);
    return sessionId;
  }
  
  async getSession(sessionId: string): Promise<SearchSession | null> {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    
    // Update last activity
    session.lastActivity = new Date();
    
    return { ...session }; // Return copy to prevent mutation
  }
  
  async updateSession(sessionId: string, updates: Partial<SearchSession>): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    
    // Update session fields
    Object.assign(session, updates);
    session.lastActivity = new Date();
    
    // If context is being updated, ensure arrays exist
    if (updates.context) {
      session.context = {
        ...session.context,
        ...updates.context,
        excludedPapers: updates.context.excludedPapers || session.context.excludedPapers || [],
        preferredPapers: updates.context.preferredPapers || session.context.preferredPapers || [],
        searchHistory: updates.context.searchHistory || session.context.searchHistory || []
      };
    }
  }
  
  async closeSession(sessionId: string, saveContext: boolean = true): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    
    session.isActive = false;
    session.lastActivity = new Date();
    
    if (saveContext) {
      // In a real implementation, we might save to persistent storage
      console.log(`Session ${sessionId} closed and context saved`);
    } else {
      // Clean up session data
      this.sessions.delete(sessionId);
      this.sessionCaches.delete(sessionId);
      
      // Remove from user sessions tracking
      if (session.userId) {
        const userSessions = this.userSessions.get(session.userId) || [];
        const index = userSessions.indexOf(sessionId);
        if (index > -1) {
          userSessions.splice(index, 1);
          this.userSessions.set(session.userId, userSessions);
        }
      }
      
      console.log(`Session ${sessionId} closed and data cleaned up`);
    }
  }
  
  async listSessions(userId?: string): Promise<SearchSession[]> {
    if (userId) {
      const sessionIds = this.userSessions.get(userId) || [];
      return sessionIds
        .map(id => this.sessions.get(id))
        .filter(session => session !== undefined && session.isActive) as SearchSession[];
    }
    
    // Return all active sessions
    return Array.from(this.sessions.values())
      .filter(session => session.isActive);
  }
  
  // Session History Management
  async addSearchHistory(
    sessionId: string, 
    query: string, 
    results: any[], 
    selectedResult?: string
  ): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) return;
    
    const historyEntry: SearchHistoryEntry = {
      timestamp: new Date(),
      query,
      results: results.map(result => ({
        literatureId: result.record.id,
        score: result.score,
        wasShown: true,
        wasSelected: result.record.id === selectedResult
      })),
      selectedResult
    };
    
    session.history.push(historyEntry);
    
    // Update session context
    session.context.searchHistory.push(query);
    if (selectedResult) {
      session.context.preferredPapers.push(selectedResult);
    }
    
    await this.updateSession(sessionId, {
      history: session.history,
      context: session.context
    });
  }
  
  async addFeedback(sessionId: string, feedback: SessionFeedback): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) return;
    
    // Find the relevant history entry
    const latestHistory = session.history[session.history.length - 1];
    if (latestHistory) {
      const resultRef = latestHistory.results.find(r => r.literatureId === feedback.literatureId);
      if (resultRef) {
        resultRef.feedback = feedback.relevant ? 'relevant' : 'not-relevant';
        resultRef.wasSelected = feedback.relevant;
        
        // Update context based on feedback
        if (feedback.relevant) {
          if (!session.context.preferredPapers.includes(feedback.literatureId)) {
            session.context.preferredPapers.push(feedback.literatureId);
          }
        } else {
          if (!session.context.excludedPapers.includes(feedback.literatureId)) {
            session.context.excludedPapers.push(feedback.literatureId);
          }
        }
      }
    }
    
    await this.updateSession(sessionId, {
      history: session.history,
      context: session.context
    });
  }
  
  // Cache Management
  getSessionCache(sessionId: string): SessionCache | null {
    return this.sessionCaches.get(sessionId) || null;
  }
  
  async cacheQuery(
    sessionId: string, 
    query: string, 
    embedding: number[], 
    results: any[]
  ): Promise<void> {
    const cache = this.sessionCaches.get(sessionId);
    if (!cache) return;
    
    const queryHash = this.hashQuery(query);
    const cacheEntry: QueryCacheEntry = {
      queryHash,
      embedding,
      results: results.map(result => ({
        literatureId: result.record.id,
        score: result.score,
        wasShown: true
      })),
      timestamp: new Date(),
      hitCount: 1,
      avgScore: results.reduce((sum, r) => sum + r.score, 0) / results.length
    };
    
    cache.queryCache.set(queryHash, cacheEntry);
    
    // Cache literature records too
    for (const result of results) {
      const litCache: CachedLiterature = {
        literatureId: result.record.id,
        record: result.record,
        lastAccessed: new Date(),
        accessCount: 1
      };
      cache.literatureCache.set(result.record.id, litCache);
    }
    
    // Enforce cache size limits
    this.enforceCacheLimits(cache);
  }
  
  async getCachedQuery(sessionId: string, query: string): Promise<QueryCacheEntry | null> {
    const cache = this.sessionCaches.get(sessionId);
    if (!cache) return null;
    
    const queryHash = this.hashQuery(query);
    const entry = cache.queryCache.get(queryHash);
    
    if (entry) {
      // Update hit count and timestamp
      entry.hitCount++;
      entry.timestamp = new Date();
      return { ...entry }; // Return copy
    }
    
    return null;
  }
  
  async getCachedLiterature(sessionId: string, literatureId: string): Promise<any | null> {
    const cache = this.sessionCaches.get(sessionId);
    if (!cache) return null;
    
    const entry = cache.literatureCache.get(literatureId);
    if (entry) {
      entry.accessCount++;
      entry.lastAccessed = new Date();
      return entry.record;
    }
    
    return null;
  }
  
  // Analytics
  async getSessionStats(sessionId: string): Promise<SessionStats> {
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    
    const now = new Date();
    const sessionDurationMs = now.getTime() - session.createdAt.getTime();
    
    const totalSearches = session.history.length;
    const totalResultsViewed = session.history.reduce(
      (sum, entry) => sum + entry.results.length, 0
    );
    const avgResultsPerSearch = totalSearches > 0 ? totalResultsViewed / totalSearches : 0;
    
    const feedbackProvided = session.history.reduce(
      (sum, entry) => sum + entry.results.filter(r => r.feedback).length, 0
    );
    
    // Analyze most successful queries (those with selected results)
    const successfulQueries = session.history
      .filter(entry => entry.selectedResult)
      .map(entry => entry.query)
      .slice(0, 5);
    
    // Extract common topics from queries (simple word frequency)
    const allWords = session.history.flatMap(entry => 
      entry.query.toLowerCase().split(/\s+/).filter(word => word.length > 3)
    );
    const wordFrequency = this.countWordFrequency(allWords);
    const commonTopics = Object.entries(wordFrequency)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word]) => word);
    
    return {
      sessionId,
      totalSearches,
      totalResultsViewed,
      avgResultsPerSearch,
      feedbackProvided,
      sessionDurationMs,
      mostSuccessfulQueries: successfulQueries,
      commonTopics
    };
  }
  
  // Private helper methods
  private generateSessionId(): string {
    return `sess_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
  
  private createInitialContext(options: SessionCreationOptions): SessionContext {
    return {
      paperTopic: options.initialTopic || '',
      relatedFields: [],
      excludedPapers: [],
      preferredPapers: [],
      searchHistory: [],
      paperStructure: options.paperStructure,
      writingStage: options.writingStage
    };
  }
  
  private createInitialPreferences(initialPrefs?: Partial<UserPreferences>): UserPreferences {
    return {
      preferredAuthors: [],
      preferredVenues: [],
      preferredYears: {},
      excludePreprints: false,
      language: 'en',
      searchWeighting: {
        title: 0.4,
        abstract: 0.3,
        keywords: 0.2,
        citations: 0.1
      },
      ...initialPrefs
    };
  }
  
  private hashQuery(query: string): string {
    // Simple hash function for demo purposes
    let hash = 0;
    for (let i = 0; i < query.length; i++) {
      const char = query.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }
  
  private enforceCacheLimits(cache: SessionCache): void {
    // Limit query cache size
    if (cache.queryCache.size > this.MAX_CACHE_SIZE) {
      const entries = Array.from(cache.queryCache.entries());
      entries.sort((a, b) => a[1].timestamp.getTime() - b[1].timestamp.getTime());
      const toRemove = entries.slice(0, entries.length - this.MAX_CACHE_SIZE);
      toRemove.forEach(([key]) => cache.queryCache.delete(key));
    }
    
    // Limit literature cache size
    if (cache.literatureCache.size > this.MAX_CACHE_SIZE) {
      const entries = Array.from(cache.literatureCache.entries());
      entries.sort((a, b) => a[1].lastAccessed.getTime() - b[1].lastAccessed.getTime());
      const toRemove = entries.slice(0, entries.length - this.MAX_CACHE_SIZE);
      toRemove.forEach(([key]) => cache.literatureCache.delete(key));
    }
  }
  
  private countWordFrequency(words: string[]): Record<string, number> {
    const frequency: Record<string, number> = {};
    for (const word of words) {
      frequency[word] = (frequency[word] || 0) + 1;
    }
    return frequency;
  }
  
  private startCleanupTimer(): void {
    setInterval(() => {
      this.cleanupExpiredSessions();
    }, this.SESSION_CLEANUP_INTERVAL_MS);
  }
  
  private cleanupExpiredSessions(): void {
    const now = new Date();
    const expiredSessions: string[] = [];
    
    for (const [sessionId, session] of this.sessions.entries()) {
      const inactiveTime = now.getTime() - session.lastActivity.getTime();
      if (inactiveTime > this.DEFAULT_SESSION_TIMEOUT_MS && session.isActive) {
        expiredSessions.push(sessionId);
      }
    }
    
    for (const sessionId of expiredSessions) {
      console.log(`Cleaning up expired session: ${sessionId}`);
      this.closeSession(sessionId, false);
    }
  }
}