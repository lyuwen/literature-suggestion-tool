"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MockLiteratureService = void 0;
class MockLiteratureService {
    constructor() {
        this.literatureDatabase = this.generateMockData();
    }
    generateMockData() {
        const venues = [
            'Nature', 'Science', 'PNAS', 'IEEE Transactions on Pattern Analysis and Machine Intelligence',
            'ACM SIGGRAPH', 'Journal of Machine Learning Research', 'NeurIPS', 'ICML', 'CVPR', 'ACL'
        ];
        const keywordsSets = [
            ['machine learning', 'deep learning', 'neural networks', 'computer vision'],
            ['natural language processing', 'transformer', 'attention', 'language model'],
            ['reinforcement learning', 'multi-agent systems', 'game theory'],
            ['bioinformatics', 'genomics', 'computational biology'],
            ['quantum computing', 'quantum algorithms', 'quantum information'],
            ['human-computer interaction', 'user experience', 'accessibility'],
            ['distributed systems', 'cloud computing', 'edge computing'],
            ['cryptography', 'security', 'privacy', 'blockchain']
        ];
        const mockData = [];
        for (let i = 1; i <= 50; i++) {
            const venue = venues[Math.floor(Math.random() * venues.length)];
            const keywords = keywordsSets[Math.floor(Math.random() * keywordsSets.length)];
            mockData.push({
                id: `lit-${i.toString().padStart(3, '0')}`,
                title: `A Novel Approach to ${keywords[0]}`,
                authors: [
                    `Researcher ${i}A`,
                    `Researcher ${i}B`,
                    `Professor ${i}C`
                ],
                abstract: `This paper introduces a groundbreaking method for ${keywords[0]}. We propose a new framework that significantly improves upon existing techniques in ${keywords[1]}. Our experiments demonstrate state-of-the-art performance on benchmark datasets.`,
                publicationDate: `202${Math.floor(Math.random() * 4)}-${(Math.floor(Math.random() * 12) + 1).toString().padStart(2, '0')}-${(Math.floor(Math.random() * 28) + 1).toString().padStart(2, '0')}`,
                venue,
                keywords,
                citationCount: Math.floor(Math.random() * 1000),
                pdfUrl: `https://example.com/papers/lit-${i.toString().padStart(3, '0')}.pdf`
            });
        }
        return mockData;
    }
    async search(query, options = {}) {
        const limit = options.limit || 10;
        const minScore = options.minScore || 0.3;
        // Simple keyword matching for mock
        const queryLower = query.toLowerCase();
        const results = [];
        for (const record of this.literatureDatabase) {
            let score = 0;
            // Check title
            if (record.title.toLowerCase().includes(queryLower)) {
                score += 0.4;
            }
            // Check abstract
            if (record.abstract.toLowerCase().includes(queryLower)) {
                score += 0.3;
            }
            // Check keywords
            for (const keyword of record.keywords) {
                if (queryLower.includes(keyword.toLowerCase())) {
                    score += 0.2;
                }
            }
            // Add some randomness for demo purposes
            score += Math.random() * 0.2;
            if (score > minScore) {
                results.push({
                    record,
                    score: Math.min(score, 1.0),
                    explanation: this.generateExplanation(record, query)
                });
            }
        }
        // Sort by score and limit results
        return results
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);
    }
    async getById(id) {
        return this.literatureDatabase.find(record => record.id === id) || null;
    }
    async batchSearch(queries, options = {}) {
        const results = [];
        for (const query of queries) {
            const queryResults = await this.search(query, options);
            results.push(queryResults);
        }
        return results;
    }
    generateExplanation(record, query) {
        const explanations = [
            `Matches keywords: ${record.keywords.slice(0, 3).join(', ')}`,
            `Published in ${record.venue}, highly cited (${record.citationCount} citations)`,
            `Authors ${record.authors[0]} et al. have expertise in this area`,
            `Abstract contains relevant concepts from your query`,
            `Recent publication (${record.publicationDate}) in this field`
        ];
        return explanations[Math.floor(Math.random() * explanations.length)];
    }
}
exports.MockLiteratureService = MockLiteratureService;
//# sourceMappingURL=mock-literature-service.js.map