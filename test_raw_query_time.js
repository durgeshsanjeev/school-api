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

// Pre-load TransportRoute before we start timing the query
const TransportRoute = require('./src/models/TransportRoute');

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const student_id = 524;
        
        console.log('--- RUN 1 ---');
        console.time('Fetch Student Run 1');
        const student = await Student.findByPk(student_id, {
            include: [
                { model: Class, attributes: ['id', 'name'] },
                { model: TransportRoute, as: 'transportRoute' }
            ],
            paranoid: false,
            logging: false
        });
        console.timeEnd('Fetch Student Run 1');
        
        console.log('--- RUN 2 ---');
        console.time('Fetch Student Run 2');
        const student2 = await Student.findByPk(student_id, {
            include: [
                { model: Class, attributes: ['id', 'name'] },
                { model: TransportRoute, as: 'transportRoute' }
            ],
            paranoid: false,
            logging: false
        });
        console.timeEnd('Fetch Student Run 2');
        
        // Let's run a raw query directly via sequelize
        console.log('--- RAW SQL RUN ---');
        console.time('Raw SQL');
        const rawSql = `SELECT * FROM students WHERE id = 524`;
        await sequelize.query(rawSql);
        console.timeEnd('Raw SQL');
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
