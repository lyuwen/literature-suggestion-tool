// test-client.js
// Simple Node.js client to test the API
const http = require('http');

class TestClient {
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl = baseUrl;
  }

  async request(method, path, data = null) {
    return new Promise((resolve, reject) => {
      const url = new URL(path, this.baseUrl);
      const options = {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname,
        method,
        headers: {
          'Content-Type': 'application/json',
        },
      };

      const req = http.request(options, (res) => {
        let body = '';
        
        res.on('data', (chunk) => {
          body += chunk;
        });
        
        res.on('end', () => {
          try {
            const response = {
              statusCode: res.statusCode,
              headers: res.headers,
              body: body ? JSON.parse(body) : null,
            };
            resolve(response);
          } catch (error) {
            reject(new Error(`Failed to parse response: ${error.message}`));
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      if (data) {
        req.write(JSON.stringify(data));
      }

      req.end();
    });
  }

  async healthCheck() {
    console.log('Testing health endpoint...');
    const response = await this.request('GET', '/health');
    console.log(`Health status: ${response.statusCode}`);
    console.log(`Response:`, response.body);
    return response;
  }

  async search(query, limit = 5) {
    console.log(`\nSearching for: "${query}" (limit: ${limit})`);
    const response = await this.request('POST', '/api/v1/search', {
      query,
      limit,
    });
    
    console.log(`Status: ${response.statusCode}`);
    console.log(`Total results: ${response.body?.totalResults || 0}`);
    
    if (response.body?.results && response.body.results.length > 0) {
      console.log('\nTop results:');
      response.body.results.slice(0, 3).forEach((result, index) => {
        console.log(`  ${index + 1}. ${result.title}`);
        console.log(`     Score: ${result.score.toFixed(3)}`);
        console.log(`     Explanation: ${result.explanation}`);
        console.log(`     Authors: ${result.authors.join(', ')}`);
        console.log('');
      });
    }
    
    return response;
  }

  async getLiterature(id) {
    console.log(`\nFetching literature: ${id}`);
    const response = await this.request('GET', `/api/v1/literature/${id}`);
    
    console.log(`Status: ${response.statusCode}`);
    if (response.body) {
      console.log(`Title: ${response.body.title}`);
      console.log(`Authors: ${response.body.authors.join(', ')}`);
      console.log(`Abstract (first 100 chars): ${response.body.abstract.substring(0, 100)}...`);
      console.log(`Keywords: ${response.body.keywords.join(', ')}`);
    }
    
    return response;
  }

  async batchSearch(queries, limit = 3) {
    console.log(`\nBatch search for ${queries.length} queries`);
    const response = await this.request('POST', '/api/v1/batch-search', {
      queries,
      limit,
    });
    
    console.log(`Status: ${response.statusCode}`);
    console.log(`Processed queries: ${response.body?.totalQueries || 0}`);
    
    if (response.body?.results) {
      response.body.results.forEach((result, index) => {
        console.log(`\nQuery ${index + 1}: "${result.query}"`);
        console.log(`  Results: ${result.results.length}`);
        if (result.results.length > 0) {
          console.log(`  Top result: ${result.results[0].title}`);
        }
      });
    }
    
    return response;
  }

  async runAllTests() {
    console.log('=== Running Literature API Tests ===\n');
    
    try {
      // Test 1: Health check
      await this.healthCheck();
      
      // Test 2: Simple search
      await this.search('machine learning', 3);
      
      // Test 3: Another search
      await this.search('natural language processing', 2);
      
      // Test 4: Get specific literature (using ID from first search)
      const searchResult = await this.search('test', 1);
      if (searchResult.body?.results?.[0]?.id) {
        await this.getLiterature(searchResult.body.results[0].id);
      }
      
      // Test 5: Batch search
      await this.batchSearch([
        'deep learning',
        'computer vision',
        'reinforcement learning'
      ], 2);
      
      // Test 6: Edge case - very specific query
      await this.search('quantum neural networks with attention mechanisms', 5);
      
      console.log('\n=== All tests completed successfully ===');
    } catch (error) {
      console.error('\n=== Test failed ===');
      console.error('Error:', error.message);
      if (error.response) {
        console.error('Response status:', error.response.statusCode);
        console.error('Response body:', error.response.body);
      }
    }
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  const client = new TestClient();
  client.runAllTests();
}

module.exports = TestClient;