const School = require('./src/models/School');
const { sequelize } = require('./src/config/database');

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const schools = await School.findAll();
        console.log('Schools count:', schools.length);
        schools.forEach(s => {
            console.log(`ID: ${s.id}, Name: ${s.name}, month_wise_fee: ${s.month_wise_fee}, composition_wise_fee: ${s.composition_wise_fee}`);
        });
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
