const fetch = require('node-fetch');

async function run() {
    try {
        console.log('Logging in...');
        const loginRes = await fetch('http://127.0.0.1:5000/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: 'owneradmind',
                password: 'Durgesh@owneR8010'
            })
        });

        const loginData = await loginRes.json();
        const token = loginData.token;

        console.log('Fetching /api/schools...');
        const res = await fetch('http://127.0.0.1:5000/api/schools', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const schools = await res.json();
        console.log(JSON.stringify(schools, null, 2));
    } catch (e) {
        console.error(e);
    }
}
run();
