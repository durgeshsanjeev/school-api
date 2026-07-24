const Student = require('./src/models/Student');
const { sequelize } = require('./src/config/database');

async function restoreStudent() {
    try {
        const id = 507;
        const student = await Student.findByPk(id, { paranoid: false });
        if (student) {
            if (student.deletedAt) {
                await student.restore();
                console.log(`Student ${id} restored successfully.`);
            } else {
                console.log(`Student ${id} is already active.`);
            }
        } else {
            console.log(`Student ${id} not found.`);
        }
    } catch (error) {
        console.error('Error:', error);
    } finally {
        process.exit();
    }
}

restoreStudent();
