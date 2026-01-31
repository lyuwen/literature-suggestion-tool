import express from 'express';
import { LiteratureService } from '../interfaces/literature-service';
export declare class LiteratureApiServer {
    private app;
    private literatureService;
    constructor(service?: LiteratureService);
    private setupMiddleware;
    private setupRoutes;
    start(port?: number): void;
    getApp(): express.Application;
}
//# sourceMappingURL=server.d.ts.map