const http = require('http');

const options = {
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/fees/student/524',
    method: 'GET',
    timeout: 5000
};

console.log('Sending request to API...');
const req = http.request(options, (res) => {
    console.log(`STATUS: ${res.statusCode}`);
    let data = '';
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => {
        console.log('Response received.');
        console.log(data.substring(0, 200));
    });
});

req.on('error', (e) => {
    console.error(`Problem with request: ${e.message}`);
});

req.end();
