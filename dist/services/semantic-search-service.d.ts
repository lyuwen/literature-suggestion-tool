import { LiteratureRecord, SearchOptions, SearchResult, LiteratureService } from '../interfaces/literature-service';
import { EmbeddingServiceOptions } from './embedding-service';
export declare class SemanticSearchService implements LiteratureService {
    private literatureDatabase;
    private embeddings;
    private embeddingService;
    private isInitialized;
    constructor(literatureData: LiteratureRecord[], embeddingOptions?: EmbeddingServiceOptions);
    private initializeEmbeddingService;
    private precomputeEmbeddings;
    private waitForInitialization;
    search(query: string, options?: SearchOptions): Promise<SearchResult[]>;
    batchSearch(queries: string[], options?: SearchOptions): Promise<SearchResult[][]>;
    getById(id: string): Promise<LiteratureRecord | null>;
    addLiterature(record: LiteratureRecord): Promise<void>;
    updateLiterature(id: string, updates: Partial<LiteratureRecord>): Promise<void>;
    removeLiterature(id: string): Promise<void>;
    private generateExplanation;
    getEmbeddingStats(): {
        provider: string;
        dimensions: number;
        totalEmbeddings: number;
        averageSimilarity?: number;
    };
    testEmbeddingService(sampleQueries?: string[]): Promise<any>;
}
//# sourceMappingURL=semantic-search-service.d.ts.map