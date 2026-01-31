// src/interfaces/literature-service.ts
export interface LiteratureRecord {
  id: string;
  title: string;
  authors: string[];
  abstract: string;
  publicationDate: string; // ISO format: YYYY-MM-DD
  venue: string;
  keywords: string[];
  citationCount?: number;
  pdfUrl?: string;
  embedding?: number[]; // Optional: pre-computed embedding vector
}

export interface SearchOptions {
  limit?: number;
  minScore?: number; // Minimum similarity score (0-1)
  includeAbstract?: boolean;
}

export interface SearchResult {
  record: LiteratureRecord;
  score: number; // Similarity score (0-1)
  explanation?: string; // Why this was suggested
}

export interface LiteratureService {
  /**
   * Search for literature based on semantic similarity
   * @param query Text input (phrase, sentence, or paragraph)
   * @param options Search configuration options
   * @returns Array of matching literature records with scores
   */
  search(query: string, options?: SearchOptions): Promise<SearchResult[]>;
  
  /**
   * Get detailed information about a specific literature
   * @param id Literature record ID
   * @returns Full literature record or null if not found
   */
  getById(id: string): Promise<LiteratureRecord | null>;
  
  /**
   * Batch search for multiple queries (more efficient)
   * @param queries Array of text inputs
   * @param options Search configuration options
   * @returns Array of search results for each query
   */
  batchSearch(queries: string[], options?: SearchOptions): Promise<SearchResult[][]>;
}

// Extension for the advanced stateful version
export interface StatefulLiteratureService extends LiteratureService {
  /**
   * Create a new search session
   * @returns Session ID for tracking context
   */
  createSession(): Promise<string>;
  
  /**
   * Search within a session (context-aware)
   * @param sessionId Session identifier
   * @param query Text input
   * @param options Search configuration options
   * @returns Search results with session context
   */
  searchInSession(sessionId: string, query: string, options?: SearchOptions): Promise<SearchResult[]>;
  
  /**
   * Provide feedback on search results (for improving suggestions)
   * @param sessionId Session identifier
   * @param resultId Literature ID that was selected/rejected
   * @param relevant Whether the result was relevant (true) or not (false)
   */
  provideFeedback(sessionId: string, resultId: string, relevant: boolean): Promise<void>;
  
  /**
   * Close a session and save its context
   * @param sessionId Session identifier
   */
  closeSession(sessionId: string): Promise<void>;
}