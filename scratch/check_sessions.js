const Session = require('../src/models/Session');
const { sequelize } = require('../src/config/database');

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const sessions = await Session.findAll();
        console.log('Sessions in DB:');
        console.log(JSON.stringify(sessions, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
