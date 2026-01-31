# Literature Suggestion Tool - Advanced Stateful Version Plan

## Session-Based Architecture

### 1. Session Management
```typescript
interface SearchSession {
  sessionId: string;
  userId?: string; // Optional user identification
  context: SessionContext;
  history: SearchHistoryEntry[];
  preferences: UserPreferences;
  createdAt: Date;
  lastActivity: Date;
  isActive: boolean;
}

interface SessionContext {
  paperTopic: string;
  relatedFields: string[];
  excludedPapers: string[]; // Papers the user has rejected
  preferredPapers: string[]; // Papers the user has selected
  searchHistory: string[];
}

interface SearchHistoryEntry {
  timestamp: Date;
  query: string;
  results: string[]; // Literature IDs returned
  selectedResult?: string; // Which result was chosen
  feedback?: Record<string, boolean>; // Relevance feedback per result
}
```

### 2. Context-Aware Search
- **Initial search**: Use semantic similarity + keyword matching
- **Subsequent searches**: Incorporate session context:
  - Boost papers from preferred authors/venues
  - Downweight excluded papers
  - Consider previously successful search patterns
  - Use collaborative filtering if user data available

### 3. Caching Strategy
```typescript
interface SearchCache {
  queryHash: string;
  embedding: number[];
  results: SearchResult[];
  timestamp: Date;
  hitCount: number;
}

interface SessionCache {
  sessionId: string;
  queryCache: Map<string, SearchCache>;
  literatureCache: Map<string, LiteratureRecord>; // Full records
}
```

### 4. Advanced Features

#### A. Query Refinement
```typescript
interface QueryRefinement {
  originalQuery: string;
  expandedQuery: string;
  addedKeywords: string[];
  removedKeywords: string[];
  confidence: number;
}

// Automatically refine queries based on:
// 1. Previous successful queries in session
// 2. User's field of study
// 3. Temporal relevance (recent vs classic papers)
```

#### B. Result Ranking Enhancement
```typescript
interface EnhancedRanking {
  semanticScore: number; // Original similarity
  contextScore: number; // Session context relevance
  popularityScore: number; // Citation count, venue prestige
  noveltyScore: number; // Publication recency
  personalizationScore: number; // User-specific preferences
  finalScore: number; // Weighted combination
}
```

#### C. Collaborative Filtering
```typescript
interface CollaborativeSuggestion {
  basedOn: string[]; // Which users/sessions contributed
  paperId: string;
  confidence: number;
  reason: string; // "Users with similar interests also referenced this"
}
```

### 5. Implementation Plan

#### Phase 1: Basic Session Management (Week 1-2)
- Create session store (in-memory → Redis)
- Track search history
- Store user preferences
- Simple context persistence

#### Phase 2: Context-Aware Search (Week 3-4)
- Integrate session context into search
- Implement query refinement
- Add basic caching
- Create feedback mechanism

#### Phase 3: Advanced Features (Week 5-6)
- Enhanced ranking algorithm
- Collaborative filtering
- ML-based suggestion improvement
- Performance optimization

#### Phase 4: Integration & Scaling (Week 7-8)
- Database integration (PostgreSQL + vector extensions)
- Distributed caching
- API rate limiting
- Monitoring & analytics

### 6. Technology Stack

#### Backend
- **Node.js/TypeScript**: Current implementation
- **Redis**: Session storage & caching
- **PostgreSQL + pgvector**: Vector similarity search
- **Elasticsearch**: Full-text search alternative

#### Machine Learning
- **SentenceTransformers**: Better embeddings
- **scikit-learn**: Collaborative filtering
- **TensorFlow.js**: On-device ML (optional)

#### Deployment
- **Docker**: Containerization
- **Kubernetes**: Orchestration
- **Nginx**: Load balancing
- **Prometheus + Grafana**: Monitoring

### 7. API Extension for Stateful Version

```typescript
// New endpoints
POST /api/v2/sessions - Create new session
POST /api/v2/sessions/{sessionId}/search - Context-aware search
POST /api/v2/sessions/{sessionId}/feedback - Provide relevance feedback
GET /api/v2/sessions/{sessionId}/recommendations - Get personalized recommendations
DELETE /api/v2/sessions/{sessionId} - Close session
```

### 8. Performance Considerations

1. **Embedding caching**: Store computed embeddings
2. **Batch processing**: Process multiple queries efficiently
3. **Incremental updates**: Update indexes without full rebuild
4. **Load balancing**: Distribute search across multiple nodes
5. **Query optimization**: Use approximate nearest neighbor for large datasets

### 9. Evaluation Metrics

- **Precision@k**: Relevance of top k results
- **Recall**: Coverage of relevant literature
- **User satisfaction**: Feedback scores
- **Session completion rate**: Do users find what they need?
- **Time to first relevant result**

### 10. Future Directions

1. **Multi-modal search**: Include figures, tables, equations
2. **Citation graph analysis**: Suggest papers that cite/are cited by relevant work
3. **Cross-lingual support**: Search non-English literature
4. **Real-time updates**: Incorporate newly published papers
5. **Integration with reference managers**: Zotero, Mendeley, EndNote