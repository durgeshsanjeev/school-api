const Student = require('./src/models/Student');
const Class = require('./src/models/Class');
const School = require('./src/models/School');
const { sequelize } = require('./src/config/database');
require('./src/models/associations')();
const TransportRoute = require('./src/models/TransportRoute');

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const student_id = 524;
        
        for (let i = 1; i <= 10; i++) {
            const start = Date.now();
            await Student.findByPk(student_id, {
                include: [
                    { model: Class, attributes: ['id', 'name'] },
                    { model: TransportRoute, as: 'transportRoute' }
                ],
                paranoid: false,
                logging: false
            });
            console.log(`Query ${i} took ${Date.now() - start} ms`);
        }
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
