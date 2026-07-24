const http = require('http');

// Authenticate to get a token
const loginData = JSON.stringify({
    username: 'owneradmind',
    password: 'Durgesh@owneR8010'
});

const reqLogin = http.request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/login',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(loginData)
    }
}, (res) => {
    let body = '';
    res.on('data', chunk => body += chunk);
    res.on('end', () => {
        const response = JSON.parse(body);
        const token = response.token;
        if (!token) {
            console.error('Failed to authenticate:', response);
            return;
        }
        
        console.log('Authenticated! Fetching server IP...');
        // Request server IP
        const reqIp = http.request({
            hostname: '127.0.0.1',
            port: 5000,
            path: '/api/schools/server-ip',
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        }, (resIp) => {
            let bodyIp = '';
            resIp.on('data', chunk => bodyIp += chunk);
            resIp.on('end', () => {
                console.log('STATUS:', resIp.statusCode);
                console.log('RESPONSE:', bodyIp);
            });
        });
        reqIp.end();
    });
});

reqLogin.write(loginData);
reqLogin.end();
