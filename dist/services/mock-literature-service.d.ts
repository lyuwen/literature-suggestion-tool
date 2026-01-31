import { LiteratureRecord, SearchOptions, SearchResult, LiteratureService } from '../interfaces/literature-service';
export declare class MockLiteratureService implements LiteratureService {
    private literatureDatabase;
    constructor();
    private generateMockData;
    search(query: string, options?: SearchOptions): Promise<SearchResult[]>;
    getById(id: string): Promise<LiteratureRecord | null>;
    batchSearch(queries: string[], options?: SearchOptions): Promise<SearchResult[][]>;
    private generateExplanation;
}
//# sourceMappingURL=mock-literature-service.d.ts.map