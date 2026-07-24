const fetch = require('node-fetch'); // wait, the environment might support global fetch (Node 18+). Since we saw fetch in test_api_speed.js, it's global or it ran fine. We'll use global fetch.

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

        if (!loginRes.ok) {
            const errText = await loginRes.text();
            console.error('Login failed:', errText);
            return;
        }

        const loginData = await loginRes.json();
        const token = loginData.token;
        console.log('Logged in successfully. Token obtained.');

        console.log('Sending POST to /api/master/sessions with school_id: 1 (which does not exist)...');
        const res = await fetch('http://127.0.0.1:5000/api/master/sessions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                start_year: '2027',
                end_year: '2028',
                session_code: '2027-2028',
                start_month: 'April',
                end_month: 'March'
            })
        });

        const data = await res.json();
        console.log('Response Status:', res.status);
        console.log('Response Body:', JSON.stringify(data, null, 2));

    } catch (err) {
        console.error('Error in request:', err);
    }
}

run();
