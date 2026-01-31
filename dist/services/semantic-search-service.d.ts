import { LiteratureRecord, SearchOptions, SearchResult, LiteratureService } from '../interfaces/literature-service';
export declare class SemanticSearchService implements LiteratureService {
    private literatureDatabase;
    private embeddings;
    private embeddingModel;
    constructor(literatureData: LiteratureRecord[]);
    private precomputeEmbeddings;
    search(query: string, options?: SearchOptions): Promise<SearchResult[]>;
    getById(id: string): Promise<LiteratureRecord | null>;
    batchSearch(queries: string[], options?: SearchOptions): Promise<SearchResult[][]>;
    private generateSemanticExplanation;
    addLiterature(record: LiteratureRecord): Promise<void>;
}
//# sourceMappingURL=semantic-search-service.d.ts.map