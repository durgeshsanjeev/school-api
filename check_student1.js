const Student = require('./src/models/Student');
const { sequelize } = require('./src/config/database');
const { Op } = require('sequelize');
require('./src/models/associations')();

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const students = await Student.findAll({
            where: {
                [Op.or]: [
                    { username: 'student1' },
                    { admission_number: 'student1' }
                ]
            },
            paranoid: false
        });
        
        console.log('Results found:', students.length);
        students.forEach(s => {
            console.log(`ID: ${s.id}, Username: ${s.username}, AdmNo: ${s.admission_number}, DeletedAt: ${s.deletedAt}, Status: ${s.status}`);
        });
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
