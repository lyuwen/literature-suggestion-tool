// simple-test.js
// Simple test script to verify the literature suggestion tool works

const http = require('http');
const { MockLiteratureService } = require('./dist/services/mock-literature-service');
const { SemanticSearchService } = require('./dist/services/semantic-search-service');

async function testMockService() {
  console.log('=== Testing Mock Literature Service ===\n');
  
  const service = new MockLiteratureService();
  
  // Test 1: Get by ID
  console.log('1. Testing getById...');
  const record = await service.getById('lit-001');
  if (record) {
    console.log(`   ✓ Found: ${record.title}`);
    console.log(`     Authors: ${record.authors.join(', ')}`);
  } else {
    console.log('   ✗ Not found');
  }
  
  // Test 2: Search
  console.log('\n2. Testing search...');
  const results = await service.search('machine learning', { limit: 3 });
  console.log(`   ✓ Found ${results.length} results`);
  if (results.length > 0) {
    console.log(`   Top result: ${results[0].record.title}`);
    console.log(`   Score: ${results[0].score.toFixed(3)}`);
    console.log(`   Explanation: ${results[0].explanation}`);
  }
  
  // Test 3: Batch search
  console.log('\n3. Testing batch search...');
  const batchResults = await service.batchSearch(['ai', 'ml', 'nlp'], { limit: 2 });
  console.log(`   ✓ Processed ${batchResults.length} queries`);
  batchResults.forEach((queryResults, index) => {
    console.log(`   Query ${index + 1}: ${queryResults.length} results`);
  });
  
  console.log('\n=== Mock Service Tests Complete ===\n');
}

async function testAPI() {
  console.log('=== Testing API Server ===\n');
  
  const baseUrl = 'http://localhost:3000';
  
  // Test health endpoint
  console.log('1. Testing health endpoint...');
  try {
    const health = await fetch(`${baseUrl}/health`);
    const data = await health.json();
    console.log(`   ✓ Status: ${data.status}`);
  } catch (error) {
    console.log(`   ✗ Failed: ${error.message}`);
    return;
  }
  
  // Test search endpoint
  console.log('\n2. Testing search endpoint...');
  try {
    const response = await fetch(`${baseUrl}/api/v1/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'deep learning neural networks',
        limit: 2
      })
    });
    
    const data = await response.json();
    console.log(`   ✓ Status: ${response.status}`);
    console.log(`   Total results: ${data.totalResults}`);
    
    if (data.results.length > 0) {
      console.log(`   Top result: ${data.results[0].title}`);
    }
  } catch (error) {
    console.log(`   ✗ Failed: ${error.message}`);
  }
  
  // Test get literature endpoint
  console.log('\n3. Testing get literature endpoint...');
  try {
    // First get an ID
    const searchResponse = await fetch(`${baseUrl}/api/v1/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'test', limit: 1 })
    });
    
    const searchData = await searchResponse.json();
    
    if (searchData.results.length > 0) {
      const literatureId = searchData.results[0].id;
      const response = await fetch(`${baseUrl}/api/v1/literature/${literatureId}`);
      const data = await response.json();
      console.log(`   ✓ Found: ${data.title}`);
      console.log(`     Authors: ${data.authors.join(', ')}`);
    } else {
      console.log('   ✗ No results to test with');
    }
  } catch (error) {
    console.log(`   ✗ Failed: ${error.message}`);
  }
  
  console.log('\n=== API Tests Complete ===\n');
}

async function runTests() {
  console.log('🚀 Starting Literature Suggestion Tool Tests\n');
  
  // Test the services directly
  await testMockService();
  
  // Note: API tests require the server to be running
  console.log('⚠️  Note: API tests require the server to be running on port 3000');
  console.log('   Start server with: npm start\n');
  
  // Ask if user wants to test API
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  rl.question('Is the API server running? (y/n): ', async (answer) => {
    if (answer.toLowerCase() === 'y') {
      await testAPI();
    } else {
      console.log('\nSkipping API tests. Start server and run: node simple-test.js');
    }
    
    rl.close();
    console.log('\n✅ All tests completed!');
  });
}

// Run tests if this file is executed directly
if (require.main === module) {
  runTests();
}

module.exports = { testMockService, testAPI };