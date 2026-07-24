const { sequelize } = require('./src/config/database');
const Student = require('./src/models/Student');
const Class = require('./src/models/Class');
require('./src/models/associations')();
const TransportRoute = require('./src/models/TransportRoute');

// Enable logging for this test
sequelize.options.logging = (sql) => {
    console.log(`[${new Date().toISOString()}] ${sql}`);
};

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        console.log('Starting query...');
        const start = Date.now();
        await Student.findByPk(524, {
            include: [
                { model: Class, attributes: ['id', 'name'] },
                { model: TransportRoute, as: 'transportRoute' }
            ],
            paranoid: false
        });
        console.log(`Query finished in ${Date.now() - start} ms`);
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
