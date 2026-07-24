const Student = require('./src/models/Student');
const { sequelize } = require('./src/config/database');

async function checkStudent() {
    try {
        const id = 507;
        const student = await Student.findByPk(id, { paranoid: false });
        if (student) {
            console.log('Student 507 found:', {
                id: student.id,
                name: student.name,
                deletedAt: student.deletedAt,
                status: student.status
            });
        } else {
            console.log('Student 507 NOT found in database.');
        }
    } catch (error) {
        console.error('Error:', error);
    } finally {
        process.exit();
    }
}

checkStudent();
