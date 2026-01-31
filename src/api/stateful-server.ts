// src/api/stateful-server.ts
import express, { Request, Response, NextFunction } from 'express';
import { LiteratureService } from '../interfaces/literature-service';
import { MockLiteratureService } from '../services/mock-literature-service';
import { SemanticSearchService } from '../services/semantic-search-service';
import { StatefulLiteratureServiceImpl } from '../services/stateful-literature-service';
import { SessionCreationOptions, SessionSearchOptions } from '../interfaces/session-types';
import { SessionFeedback } from '../interfaces/session-types';

export class StatefulLiteratureApiServer {
  private app: express.Application;
  private literatureService: LiteratureService;
  private statefulService: StatefulLiteratureServiceImpl;
  
  constructor(service: LiteratureService = new MockLiteratureService()) {
    this.app = express();
    this.literatureService = service;
    this.statefulService = new StatefulLiteratureServiceImpl(service);
    this.setupMiddleware();
    this.setupRoutes();
  }
  
  private setupMiddleware(): void {
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
    
    // CORS for development
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      next();
    });
    
    // Request logging
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
      next();
    });
  }
  
  private setupRoutes(): void {
    // Health check
    this.app.get('/health', (req: Request, res: Response) => {
      res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        features: ['basic', 'stateful', 'sessions']
      });
    });
    
    // Basic search endpoint (backward compatible)
    this.app.post('/api/v1/search', async (req: Request, res: Response) => {
      try {
        const { query, limit = 10, minScore = 0.3 } = req.body;
        
        if (!query || typeof query !== 'string') {
          return res.status(400).json({ 
            error: 'Query parameter is required and must be a string' 
          });
        }
        
        const results = await this.literatureService.search(query, { 
          limit: Math.min(limit, 50),
          minScore 
        });
        
        res.json({
          query,
          totalResults: results.length,
          results: this.formatSearchResults(results)
        });
      } catch (error: any) {
        console.error('Search error:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    });
    
    // Session Management Endpoints
    
    // Create new session
    this.app.post('/api/v2/sessions', async (req: Request, res: Response) => {
      try {
        const options: SessionCreationOptions = req.body;
        const sessionId = await this.statefulService.createSession(options);
        
        res.status(201).json({
          sessionId,
          message: 'Session created successfully',
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Create session error:', error);
        res.status(500).json({ error: 'Failed to create session' });
      }
    });
    
    // Get session details
    this.app.get('/api/v2/sessions/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const session = await this.statefulService.getSession(sessionId);
        
        if (!session) {
          return res.status(404).json({ error: 'Session not found' });
        }
        
        res.json({
          sessionId: session.sessionId,
          userId: session.userId,
          context: session.context,
          preferences: session.preferences,
          createdAt: session.createdAt,
          lastActivity: session.lastActivity,
          isActive: session.isActive,
          historyCount: session.history.length
        });
      } catch (error: any) {
        console.error('Get session error:', error);
        res.status(500).json({ error: 'Failed to get session' });
      }
    });
    
    // Update session
    this.app.put('/api/v2/sessions/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const updates = req.body;
        
        await this.statefulService.updateSession(sessionId, updates);
        
        res.json({
          message: 'Session updated successfully',
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Update session error:', error);
        res.status(500).json({ error: 'Failed to update session' });
      }
    });
    
    // Close session
    this.app.delete('/api/v2/sessions/:sessionId', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const { saveContext = true } = req.body;
        
        await this.statefulService.closeSession(sessionId, saveContext);
        
        res.json({
          message: 'Session closed successfully',
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Close session error:', error);
        res.status(500).json({ error: 'Failed to close session' });
      }
    });
    
    // List sessions
    this.app.get('/api/v2/sessions', async (req: Request, res: Response) => {
      try {
        const { userId } = req.query;
        const sessions = await this.statefulService.listSessions(userId as string);
        
        res.json({
          totalSessions: sessions.length,
          sessions: sessions.map(session => ({
            sessionId: session.sessionId,
            userId: session.userId,
            paperTopic: session.context.paperTopic,
            createdAt: session.createdAt,
            lastActivity: session.lastActivity,
            historyCount: session.history.length,
            preferredPapers: session.context.preferredPapers.length,
            isActive: session.isActive
          }))
        });
      } catch (error: any) {
        console.error('List sessions error:', error);
        res.status(500).json({ error: 'Failed to list sessions' });
      }
    });
    
    // Context-aware search in session
    this.app.post('/api/v2/sessions/:sessionId/search', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const { query, limit = 10, minScore = 0.3, useContext = true, useCache = true } = req.body;
        
        if (!query || typeof query !== 'string') {
          return res.status(400).json({ 
            error: 'Query parameter is required and must be a string' 
          });
        }
        
        const options: SessionSearchOptions = {
          limit: Math.min(limit, 50),
          minScore,
          useContext,
          useCache
        };
        
        const results = await this.statefulService.searchInSession(sessionId, query, options);
        
        res.json({
          sessionId,
          query,
          totalResults: results.length,
          results: this.formatSearchResults(results),
          contextUsed: useContext,
          cacheUsed: useCache
        });
      } catch (error: any) {
        console.error('Session search error:', error);
        res.status(500).json({ error: error.message || 'Session search failed' });
      }
    });
    
    // Get recommendations for session
    this.app.get('/api/v2/sessions/:sessionId/recommendations', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const { limit = 10 } = req.query;
        
        const results = await this.statefulService.getRecommendations(
          sessionId, 
          parseInt(limit as string) || 10
        );
        
        res.json({
          sessionId,
          totalRecommendations: results.length,
          recommendations: this.formatSearchResults(results),
          message: results.length > 0 
            ? 'Personalized recommendations based on your session history'
            : 'No recommendations available yet. Try searching first.'
        });
      } catch (error: any) {
        console.error('Get recommendations error:', error);
        res.status(500).json({ error: error.message || 'Failed to get recommendations' });
      }
    });
    
    // Provide feedback on search results
    this.app.post('/api/v2/sessions/:sessionId/feedback', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const feedback: SessionFeedback = {
          sessionId,
          literatureId: req.body.literatureId,
          relevant: req.body.relevant,
          timestamp: new Date(),
          notes: req.body.notes
        };
        
        await this.statefulService.provideFeedback(sessionId, feedback);
        
        res.json({
          message: 'Feedback recorded successfully',
          feedback,
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Provide feedback error:', error);
        res.status(500).json({ error: 'Failed to record feedback' });
      }
    });
    
    // Batch feedback
    this.app.post('/api/v2/sessions/:sessionId/feedback/batch', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const feedbacks: SessionFeedback[] = req.body.feedbacks.map((f: any) => ({
          sessionId,
          literatureId: f.literatureId,
          relevant: f.relevant,
          timestamp: new Date(),
          notes: f.notes
        }));
        
        await this.statefulService.provideBatchFeedback(sessionId, feedbacks);
        
        res.json({
          message: 'Batch feedback recorded successfully',
          count: feedbacks.length,
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Batch feedback error:', error);
        res.status(500).json({ error: 'Failed to record batch feedback' });
      }
    });
    
    // Update preferences
    this.app.put('/api/v2/sessions/:sessionId/preferences', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const preferences = req.body;
        
        await this.statefulService.updatePreferences(sessionId, preferences);
        
        res.json({
          message: 'Preferences updated successfully',
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Update preferences error:', error);
        res.status(500).json({ error: 'Failed to update preferences' });
      }
    });
    
    // Get session statistics
    this.app.get('/api/v2/sessions/:sessionId/stats', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const stats = await this.statefulService.getSessionStats(sessionId);
        
        res.json({
          sessionId,
          stats,
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Get session stats error:', error);
        res.status(500).json({ error: error.message || 'Failed to get session stats' });
      }
    });
    
    // Get session insights
    this.app.get('/api/v2/sessions/:sessionId/insights', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const insights = await this.statefulService.getSessionInsights(sessionId);
        
        res.json({
          sessionId,
          insights,
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Get session insights error:', error);
        res.status(500).json({ error: error.message || 'Failed to get session insights' });
      }
    });
    
    // Export session data
    this.app.get('/api/v2/sessions/:sessionId/export', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const { format = 'json' } = req.query;
        
        const data = await this.statefulService.exportSession(
          sessionId, 
          format as 'json' | 'csv' | 'bibtex'
        );
        
        // Set appropriate headers based on format
        switch (format) {
          case 'csv':
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="session_${sessionId}.csv"`);
            break;
          case 'bibtex':
            res.setHeader('Content-Type', 'text/plain');
            res.setHeader('Content-Disposition', `attachment; filename="session_${sessionId}.bib"`);
            break;
          default:
            res.setHeader('Content-Type', 'application/json');
        }
        
        res.send(data);
      } catch (error: any) {
        console.error('Export session error:', error);
        res.status(500).json({ error: error.message || 'Failed to export session' });
      }
    });
    
    // Get cache statistics
    this.app.get('/api/v2/sessions/:sessionId/cache', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const cacheStats = await this.statefulService.getCacheStats(sessionId);
        
        res.json({
          sessionId,
          cacheStats,
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Get cache stats error:', error);
        res.status(500).json({ error: error.message || 'Failed to get cache stats' });
      }
    });
    
    // Clear cache
    this.app.delete('/api/v2/sessions/:sessionId/cache', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        
        await this.statefulService.clearCache(sessionId);
        
        res.json({
          message: 'Cache cleared successfully',
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Clear cache error:', error);
        res.status(500).json({ error: 'Failed to clear cache' });
      }
    });
    
    // Pre-warm cache
    this.app.post('/api/v2/sessions/:sessionId/cache/prewarm', async (req: Request, res: Response) => {
      try {
        const { sessionId } = req.params;
        const { queries } = req.body;
        
        if (!Array.isArray(queries) || queries.length === 0) {
          return res.status(400).json({ 
            error: 'Queries parameter is required and must be a non-empty array' 
          });
        }
        
        await this.statefulService.prewarmCache(sessionId, queries);
        
        res.json({
          message: 'Cache pre-warming initiated',
          queriesProcessed: Math.min(queries.length, 10),
          timestamp: new Date().toISOString()
        });
      } catch (error: any) {
        console.error('Pre-warm cache error:', error);
        res.status(500).json({ error: 'Failed to pre-warm cache' });
      }
    });
    
    // Batch search endpoint
    this.app.post('/api/v1/batch-search', async (req: Request, res: Response) => {
      try {
        const { queries, limit = 5, minScore = 0.3 } = req.body;
        
        if (!Array.isArray(queries) || queries.length === 0) {
          return res.status(400).json({ 
            error: 'Queries parameter is required and must be a non-empty array' 
          });
        }
        
        const limitedQueries = queries.slice(0, 10);
        const results = await this.literatureService.batchSearch(limitedQueries, { 
          limit: Math.min(limit, 20),
          minScore 
        });
        
        res.json({
          totalQueries: limitedQueries.length,
          results: limitedQueries.map((query, index) => ({
            query,
            results: this.formatBatchResults(results[index])
          }))
        });
      } catch (error: any) {
        console.error('Batch search error:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    });
    
    // Get literature by ID
    this.app.get('/api/v1/literature/:id', async (req: Request, res: Response) => {
      try {
        const { id } = req.params;
        const literature = await this.literatureService.getById(id);
        
        if (!literature) {
          return res.status(404).json({ error: 'Literature not found' });
        }
        
        res.json({
          id: literature.id,
          title: literature.title,
          authors: literature.authors,
          abstract: literature.abstract,
          publicationDate: literature.publicationDate,
          venue: literature.venue,
          keywords: literature.keywords,
          citationCount: literature.citationCount,
          pdfUrl: literature.pdfUrl
        });
      } catch (error: any) {
        console.error('Get literature error:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    });
    
    // Error handling
    this.app.use((req: Request, res: Response) => {
      res.status(404).json({ error: 'Endpoint not found' });
    });
    
    this.app.use((error: any, req: Request, res: Response, next: NextFunction) => {
      console.error('Unhandled error:', error);
      res.status(500).json({ error: 'Internal server error' });
    });
  }
  
  private formatSearchResults(results: any[]): any[] {
    return results.map(result => ({
      id: result.record.id,
      title: result.record.title,
      authors: result.record.authors,
      venue: result.record.venue,
      publicationDate: result.record.publicationDate,
      score: result.score,
      explanation: result.explanation,
      citationCount: result.record.citationCount,
      preview: {
        abstract: result.record.abstract.substring(0, 200) + '...',
        keywords: result.record.keywords
      }
    }));
  }
  
  private formatBatchResults(results: any[]): any[] {
    return results.map(result => ({
      id: result.record.id,
      title: result.record.title,
      authors: result.record.authors,
      venue: result.record.venue,
      score: result.score,
      explanation: result.explanation
    }));
  }
  
  start(port: number = 3000): void {
    this.app.listen(port, () => {
      console.log(`Stateful Literature Suggestion API server running on port ${port}`);
      console.log(`Health check: http://localhost:${port}/health`);
      console.log(`\n=== V1 API (Basic) ===`);
      console.log(`Search: POST http://localhost:${port}/api/v1/search`);
      console.log(`Batch search: POST http://localhost:${port}/api/v1/batch-search`);
      console.log(`Literature: GET http://localhost:${port}/api/v1/literature/:id`);
      console.log(`\n=== V2 API (Stateful) ===`);
      console.log(`Create session: POST http://localhost:${port}/api/v2/sessions`);
      console.log(`Session search: POST http://localhost:${port}/api/v2/sessions/:id/search`);
      console.log(`Recommendations: GET http://localhost:${port}/api/v2/sessions/:id/recommendations`);
      console.log(`Feedback: POST http://localhost:${port}/api/v2/sessions/:id/feedback`);
      console.log(`Stats: GET http://localhost:${port}/api/v2/sessions/:id/stats`);
      console.log(`Insights: GET http://localhost:${port}/api/v2/sessions/:id/insights`);
      console.log(`\nServer ready with stateful features!`);
    });
  }
  
  getApp(): express.Application {
    return this.app;
  }
}

// Example usage
if (require.main === module) {
  // Choose which service to use
  const useSemanticSearch = process.env.USE_SEMANTIC === 'true';
  
  let service: LiteratureService;
  if (useSemanticSearch) {
    const mockService = new MockLiteratureService();
    // Get the mock data to initialize semantic search
    const mockData = (mockService as any).literatureDatabase;
    service = new SemanticSearchService(mockData);
  } else {
    service = new MockLiteratureService();
  }
  
  const server = new StatefulLiteratureApiServer(service);
  const port = parseInt(process.env.PORT || '3000', 10);
  server.start(port);
}