const Student = require('./src/models/Student');
const Class = require('./src/models/Class');
const FeeMaster = require('./src/models/FeeMaster');
const FeePayment = require('./src/models/FeePayment');
const { sequelize } = require('./src/config/database');

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const studentCount = await Student.count();
        const classCount = await Class.count();
        const masterCount = await FeeMaster.count();
        const paymentCount = await FeePayment.count();
        
        console.log(`students: ${studentCount}`);
        console.log(`classes: ${classCount}`);
        console.log(`fee_masters: ${masterCount}`);
        console.log(`fee_payments: ${paymentCount}`);
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
