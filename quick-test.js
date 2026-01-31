// quick-test.js
const { MockLiteratureService } = require('./dist/services/mock-literature-service');

async function quickTest() {
  console.log('🧪 Quick test of Literature Suggestion Tool\n');
  
  const service = new MockLiteratureService();
  
  // Test basic functionality
  console.log('1. Testing basic search...');
  const results = await service.search('machine learning deep neural networks', { limit: 3 });
  console.log(`   Found ${results.length} results`);
  
  if (results.length > 0) {
    console.log('\n   Top 3 results:');
    results.forEach((result, i) => {
      console.log(`   ${i + 1}. ${result.record.title}`);
      console.log(`      Score: ${result.score.toFixed(3)}`);
      console.log(`      Why: ${result.explanation}`);
      console.log(`      Authors: ${result.record.authors.join(', ')}`);
      console.log('');
    });
  }
  
  // Test batch search
  console.log('2. Testing batch search...');
  const batchResults = await service.batchSearch([
    'natural language processing',
    'computer vision',
    'reinforcement learning'
  ], { limit: 2 });
  
  console.log(`   Processed ${batchResults.length} queries`);
  batchResults.forEach((queryResults, i) => {
    console.log(`   Query ${i + 1}: ${queryResults.length} results`);
  });
  
  // Test get by ID
  console.log('\n3. Testing get by ID...');
  if (results.length > 0) {
    const firstId = results[0].record.id;
    const record = await service.getById(firstId);
    if (record) {
      console.log(`   Found: ${record.title}`);
      console.log(`   Abstract (first 100 chars): ${record.abstract.substring(0, 100)}...`);
      console.log(`   Keywords: ${record.keywords.join(', ')}`);
    }
  }
  
  console.log('\n✅ Quick test completed successfully!');
  console.log('\n📋 Next steps:');
  console.log('   1. Start API server: npm start');
  console.log('   2. Open web-interface.html in browser');
  console.log('   3. Test the API endpoints');
}

quickTest().catch(console.error);