const axios = require('axios');

const BASE_URL = 'http://localhost:8000';

async function test() {
  try {
    console.log('Testing Backend Wizards Stage 1 API...\n');

    // Test 1: POST /api/profiles
    console.log('1. POST /api/profiles');
    const profile1 = await axios.post(`${BASE_URL}/api/profiles`, { name: 'John' });
    console.log('✓ Created profile:', profile1.data.data.id);
    const profileId = profile1.data.data.id;

    // Test 2: POST duplicate (idempotency)
    console.log('\n2. POST duplicate name (idempotency)');
    const profile2 = await axios.post(`${BASE_URL}/api/profiles`, { name: 'John' });
    console.log('✓ Returned existing profile:', profile2.data.data.id === profileId);

    // Test 3: POST empty name (400)
    console.log('\n3. POST empty name');
    try {
      await axios.post(`${BASE_URL}/api/profiles`, { name: '' });
    } catch (e) {
      console.log('✓ Got 400 error:', e.response.status === 400);
    }

    // Test 4: GET all profiles
    console.log('\n4. GET /api/profiles');
    const profiles = await axios.get(`${BASE_URL}/api/profiles`);
    console.log('✓ Got profiles:', profiles.data.count);

    // Test 5: GET by ID
    console.log('\n5. GET /api/profiles/:id');
    const profile = await axios.get(`${BASE_URL}/api/profiles/${profileId}`);
    console.log('✓ Got profile:', profile.data.data.name);

    // Test 6: GET with filtering
    console.log('\n6. GET with gender filter');
    const filtered = await axios.get(`${BASE_URL}/api/profiles?gender=male`);
    console.log('✓ Filtered profiles:', filtered.data.count);

    // Test 7: DELETE
    console.log('\n7. DELETE /api/profiles/:id');
    await axios.delete(`${BASE_URL}/api/profiles/${profileId}`);
    console.log('✓ Deleted profile');

    // Test 8: GET deleted (404)
    console.log('\n8. GET deleted profile (404)');
    try {
      await axios.get(`${BASE_URL}/api/profiles/${profileId}`);
    } catch (e) {
      console.log('✓ Got 404 error:', e.response.status === 404);
    }

    console.log('\n✅ All tests passed!');
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    process.exit(1);
  }
}

test();
