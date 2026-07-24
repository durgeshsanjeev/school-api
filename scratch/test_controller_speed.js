const { connectDB } = require('../src/config/database');
const initAssociations = require('../src/models/associations');
const masterController = require('../src/controllers/masterController');

async function test() {
    await connectDB();
    initAssociations();

    const req = {
        query: {},
        user: {
            role: 'owner',
            school_id: null
        }
    };

    const res = {
        json: function(data) {
            console.log('Controller returned JSON successfully!');
            console.log(`Returned data size: ${data.length}`);
            console.log('Data:', JSON.stringify(data, null, 2));
        },
        status: function(code) {
            console.log(`Controller returned status code: ${code}`);
            return this;
        }
    };

    console.log('Running getAllSessions controller directly...');
    const start = Date.now();
    await masterController.getAllSessions(req, res);
    console.log(`getAllSessions executed in ${Date.now() - start}ms`);
    process.exit(0);
}

test().catch(err => {
    console.error(err);
    process.exit(1);
});
