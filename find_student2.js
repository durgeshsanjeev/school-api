const Student = require('./src/models/Student');
const Class = require('./src/models/Class');
const School = require('./src/models/School');
const { sequelize } = require('./src/config/database');
require('./src/models/associations')();

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const students = await Student.findAll({
            where: { name: 'Student2' },
            include: [{ model: Class }, { model: School }]
        });
        
        console.log(`Found ${students.length} students named Student2:`);
        students.forEach(s => {
            console.log(`ID: ${s.id}, Name: ${s.name}, Class: ${s.Class?.name} (ID: ${s.class_id}), School: ${s.School?.name} (ID: ${s.school_id})`);
        });
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
