// src/interfaces/session-types.ts
export interface SearchSession {
  sessionId: string;
  userId?: string; // Optional user identification
  context: SessionContext;
  history: SearchHistoryEntry[];
  preferences: UserPreferences;
  createdAt: Date;
  lastActivity: Date;
  isActive: boolean;
}

export interface SessionContext {
  paperTopic: string;
  relatedFields: string[];
  excludedPapers: string[]; // Papers the user has rejected
  preferredPapers: string[]; // Papers the user has selected
  searchHistory: string[];
  // Enhanced context fields
  paperStructure?: {
    sections: string[];
    keywords: string[];
    targetVenues: string[];
  };
  writingStage?: 'outline' | 'drafting' | 'revising' | 'submitting';
}

export interface SearchHistoryEntry {
  timestamp: Date;
  query: string;
  results: SearchResultReference[];
  selectedResult?: string; // Which result was chosen
  feedback?: Record<string, boolean>; // Relevance feedback per result
  refinedQuery?: string; // If query was refined
}

export interface SearchResultReference {
  literatureId: string;
  score: number;
  wasShown: boolean;
  wasSelected?: boolean;
  feedback?: 'relevant' | 'not-relevant' | 'maybe';
}

export interface UserPreferences {
  preferredAuthors: string[];
  preferredVenues: string[];
  preferredYears?: {
    min?: number;
    max?: number;
  };
  citationThreshold?: number;
  excludePreprints?: boolean;
  language?: string;
  // Search preferences
  searchWeighting?: {
    title: number;
    abstract: number;
    keywords: number;
    citations: number;
  };
}

export interface SessionFeedback {
  sessionId: string;
  literatureId: string;
  relevant: boolean;
  timestamp: Date;
  notes?: string; // Optional user notes
}

export interface SessionCache {
  sessionId: string;
  queryCache: Map<string, QueryCacheEntry>;
  literatureCache: Map<string, CachedLiterature>;
  embeddingsCache: Map<string, number[]>; // Cached embeddings for faster search
}

export interface QueryCacheEntry {
  queryHash: string;
  embedding: number[];
  results: SearchResultReference[];
  timestamp: Date;
  hitCount: number;
  avgScore: number;
}

export interface CachedLiterature {
  literatureId: string;
  record: any; // Full literature record
  lastAccessed: Date;
  accessCount: number;
}

// Session creation options
export interface SessionCreationOptions {
  userId?: string;
  initialTopic?: string;
  initialPreferences?: Partial<UserPreferences>;
  paperStructure?: SessionContext['paperStructure'];
  writingStage?: SessionContext['writingStage'];
  sessionTimeoutMs?: number; // Auto-expire after inactivity
}

// Session search options
export interface SessionSearchOptions {
  useContext?: boolean;
  useCache?: boolean;
  refineQuery?: boolean;
  includeFeedback?: boolean;
  limit?: number;
  minScore?: number;
}

// Session statistics
export interface SessionStats {
  sessionId: string;
  totalSearches: number;
  totalResultsViewed: number;
  avgResultsPerSearch: number;
  feedbackProvided: number;
  sessionDurationMs: number;
  mostSuccessfulQueries: string[];
  commonTopics: string[];
}

// Session insights
export interface SessionInsights {
  sessionId: string;
  commonThemes: string[];
  researchGaps: string[];
  suggestedKeywords: string[];
  relatedFields: string[];
  citationPatterns: {
    mostCitedPapers: string[];
    citationClusters: string[][];
  };
  timeline: {
    queryEvolution: string[];
    topicDrift: number; // 0-1 how much topics changed
  };
  recommendations: {
    additionalSearches: string[];
    potentialReferences: string[];
    relatedWork: string[];
  };
}

// Cache statistics
export interface CacheStats {
  sessionId: string;
  queryCacheSize: number;
  literatureCacheSize: number;
  embeddingsCacheSize: number;
  cacheHitRate: number;
  avgCacheAgeMs: number;
  memoryUsage: number;
}