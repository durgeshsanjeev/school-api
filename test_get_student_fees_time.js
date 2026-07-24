const Student = require('./src/models/Student');
const Class = require('./src/models/Class');
const School = require('./src/models/School');
const FeeMaster = require('./src/models/FeeMaster');
const FeeType = require('./src/models/FeeType');
const FeePayment = require('./src/models/FeePayment');
const Session = require('./src/models/Session');
const { sequelize } = require('./src/config/database');
const { Op } = require('sequelize');
require('./src/models/associations')();

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const student_id = 524;
        
        console.time('Total Time');
        
        console.time('Fetch Student');
        const TransportRoute = require('./src/models/TransportRoute');
        const student = await Student.findByPk(student_id, {
            include: [
                { model: Class, attributes: ['id', 'name'] },
                { model: TransportRoute, as: 'transportRoute' }
            ],
            paranoid: false,
            logging: console.log
        });
        console.timeEnd('Fetch Student');
        
        console.timeEnd('Total Time');
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
