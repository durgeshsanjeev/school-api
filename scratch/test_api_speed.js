const start = Date.now();

async function run() {
    try {
        console.log('Sending login request 1...');
        let loginStart = Date.now();
        let loginRes = await fetch('http://127.0.0.1:5000/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: 'owneradmind',
                password: 'Durgesh@owneR8010'
            })
        });
        console.log(`Login 1 took ${Date.now() - loginStart}ms`);

        console.log('Sending login request 2...');
        loginStart = Date.now();
        loginRes = await fetch('http://127.0.0.1:5000/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: 'owneradmind',
                password: 'Durgesh@owneR8010'
            })
        });
        console.log(`Login 2 took ${Date.now() - loginStart}ms`);

        console.log('Sending login request 3...');
        loginStart = Date.now();
        loginRes = await fetch('http://127.0.0.1:5000/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: 'owneradmind',
                password: 'Durgesh@owneR8010'
            })
        });
        console.log(`Login 3 took ${Date.now() - loginStart}ms`);

        if (!loginRes.ok) {
            const errText = await loginRes.text();
            console.error('Login failed:', errText);
            return;
        }

        const loginData = await loginRes.json();
        const token = loginData.token;

        console.log('Sending sessions request...');
        const sessionsStart = Date.now();
        const sessionsRes = await fetch('http://127.0.0.1:5000/api/master/sessions', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const sessionsTime = Date.now() - sessionsStart;
        console.log(`Sessions response status: ${sessionsRes.status} (took ${sessionsTime}ms)`);

        if (sessionsRes.ok) {
            const data = await sessionsRes.json();
            console.log(`Sessions count: ${data.length}`);
            console.log('Sessions:', JSON.stringify(data, null, 2));
        } else {
            const errText = await sessionsRes.text();
            console.error('Sessions failed:', errText);
        }
    } catch (err) {
        console.error('Error in request:', err);
    }
}

run().then(() => {
    console.log(`Total test duration: ${Date.now() - start}ms`);
});
