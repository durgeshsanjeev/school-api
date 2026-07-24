const jwt = require('jsonwebtoken');
const http = require('http');
require('dotenv').config();

// Create a JWT token for user school3
const token = jwt.sign(
    { id: 31, username: 'school3', role: 'school_admin', school_id: 4 },
    process.env.JWT_SECRET
);

const options = {
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/fees/student/524',
    method: 'GET',
    headers: {
        'Authorization': `Bearer ${token}`
    },
    timeout: 30000
};

console.log('Sending authenticated request to API...');
const start = Date.now();

const req = http.request(options, (res) => {
    console.log(`STATUS: ${res.statusCode}`);
    let data = '';
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => {
        const duration = Date.now() - start;
        console.log(`Response received in ${duration} ms.`);
        console.log('Response body preview:', data.substring(0, 500));
    });
});

req.on('error', (e) => {
    console.error(`Problem with request: ${e.message}`);
});

req.end();
