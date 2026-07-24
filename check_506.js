
const { Student } = require('./src/models');
const { sequelize } = require('./src/config/database');

async function checkStudent() {
    try {
        const student = await Student.findByPk(506, { paranoid: false });
        if (student) {
            console.log('Student found:', JSON.stringify(student, null, 2));
        } else {
            console.log('Student 506 not found even with paranoid: false');
            const latest = await Student.findAll({ limit: 5, order: [['id', 'DESC']], paranoid: false });
            console.log('Latest students:', JSON.stringify(latest.map(s => ({ id: s.id, name: s.name, school_id: s.school_id, deletedAt: s.deletedAt })), null, 2));
        }
    } catch (error) {
        console.error('Error:', error);
    } finally {
        await sequelize.close();
    }
}

checkStudent();
