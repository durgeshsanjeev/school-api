
const fs = require('fs');
const { sequelize } = require('../config/database');
const User = require('../models/User');
const Student = require('../models/Student');

const logFile = 'debug_output.txt';

function log(message) {
    console.log(message);
    fs.appendFileSync(logFile, message + '\n');
}

async function debugData() {
    try {
        fs.writeFileSync(logFile, 'Starting debug...\n');

        await sequelize.authenticate();
        log('DB Connected');

        const staffUser = await User.findOne({ where: { username: 'staff10' } });
        if (!staffUser) {
            log('User staff10 not found');
        } else {
            log('User staff10 found: ' + JSON.stringify(staffUser.toJSON(), null, 2));

            const students = await Student.findAll({ where: { school_id: staffUser.school_id } });
            log(`Found ${students.length} students for school_id ${staffUser.school_id}`);
            if (students.length > 0) {
                log('Sample student: ' + JSON.stringify(students[0].toJSON(), null, 2));
            }

            // Check if there are ANY students
            const allStudents = await Student.findAll({ limit: 5 });
            log('First 5 students in entire DB: ' + JSON.stringify(allStudents, null, 2));
        }

    } catch (error) {
        log('Error: ' + error.message);
        log(error.stack);
    } finally {
        process.exit();
    }
}

debugData();
