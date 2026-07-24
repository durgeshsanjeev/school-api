const School = require('../src/models/School');
const { sequelize } = require('../src/config/database');

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const schools = await School.findAll();
        console.log('Schools in DB:');
        console.log(JSON.stringify(schools, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
