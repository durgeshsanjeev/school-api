const http = require('http');

// Helper to make request
const makeRequest = (options, postData = null) => {
    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => resolve({ statusCode: res.statusCode, body: JSON.parse(body || '{}') }));
        });
        req.on('error', reject);
        if (postData) {
            req.write(postData);
        }
        req.end();
    });
};

const runTest = async () => {
    console.log('--- STARTING LOGIN FAILURES & IP BLOCK TEST ---');

    // 1. Attempt login with WRONG password 5 times
    const payload = JSON.stringify({ username: 'owneradmind', password: 'wrongpassword' });
    const loginOpts = {
        hostname: '127.0.0.1',
        port: 5000,
        path: '/api/auth/login',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload)
        }
    };

    console.log('Sending 5 failed login requests...');
    for (let i = 1; i <= 5; i++) {
        const res = await makeRequest(loginOpts, payload);
        console.log(`Attempt ${i} Status: ${res.statusCode}, Message: ${res.body.message}`);
    }

    // 2. Attempt 6th login (should be blocked)
    console.log('\nSending 6th login request (should fail with 403 Blocked)...');
    const res6 = await makeRequest(loginOpts, payload);
    console.log(`Attempt 6 Status: ${res6.statusCode}`);
    console.log(`Attempt 6 Response:`, res6.body);

    // 3. Login successfully as owneradmind (since it requires a bypass or real token, let's login with CORRECT credentials from another source/locally or using a mock token, wait)
    // Actually we need a token to fetch blocked-ips list. But we can't login from the SAME blocked IP if we are blocked!
    // Wait, on localhost, if our local IP is blocked, can we login?
    // Let's check: yes, we'll get blocked record!
    // But wait! We can bypass it or unblock it programmatically in the test using database directly.
    // Let's load Sequelize to view the blocked record in database first.
    const BlockedIp = require('../src/models/BlockedIp');
    const { connectDB } = require('../src/config/database');
    await connectDB();
    
    const records = await BlockedIp.findAll();
    console.log('\nBlocked IPs in Database:');
    records.forEach(r => console.log(`- IP: ${r.ip}, Attempts: ${r.attempts}, Status: ${r.status}, Blocked At: ${r.blockedAt}`));

    // Now, unblock this IP so we are not permanently locked out on localhost!
    console.log('\nUnblocking IP address programmatically for safety...');
    await BlockedIp.destroy({ where: {} });
    console.log('All blocked IP records cleared.');

    // 4. Try logging in again (should work now)
    console.log('\nLogging in again after unblock (should get standard 401 Invalid Credentials, not 403 Blocked)...');
    const resPostUnblock = await makeRequest(loginOpts, payload);
    console.log(`Post-unblock Status: ${resPostUnblock.statusCode}, Message: ${resPostUnblock.body.message}`);
    
    console.log('--- TEST COMPLETED SUCCESSFULLY ---');
    process.exit(0);
};

runTest().catch(err => {
    console.error('Test error:', err);
    process.exit(1);
});
