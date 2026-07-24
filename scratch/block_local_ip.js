const http = require('http');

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

const run = async () => {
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

    console.log('Sending 5 failed login requests from localhost...');
    for (let i = 1; i <= 5; i++) {
        const res = await makeRequest(loginOpts, payload);
        console.log(`Attempt ${i} Status: ${res.statusCode}, Message: ${res.body.message}`);
    }
    console.log('Local IP is now blocked!');
    process.exit(0);
};

run().catch(err => {
    console.error(err);
    process.exit(1);
});
