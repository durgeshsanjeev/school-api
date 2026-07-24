const { connectDB } = require('../src/config/database');
const initAssociations = require('../src/models/associations');
const Student = require('../src/models/Student');
const Session = require('../src/models/Session');
const School = require('../src/models/School');

async function fix() {
    await connectDB();
    initAssociations();

    const schools = await School.findAll();
    console.log(`Found ${schools.length} schools.`);

    for (const school of schools) {
        // Find the active session for this school
        const activeSession = await Session.findOne({
            where: { school_id: school.id, status: 'active' }
        });

        if (!activeSession) {
            console.log(`School ID ${school.id} (${school.name}) has no active session. Skipping...`);
            continue;
        }

        console.log(`School ID ${school.id} (${school.name}) active session is: ID ${activeSession.id} (${activeSession.session_code})`);

        // Find students with null session_id
        const studentsToUpdate = await Student.findAll({
            where: { school_id: school.id, session_id: null },
            paranoid: false
        });

        if (studentsToUpdate.length === 0) {
            console.log(`No students with null session_id for school ${school.name}.`);
            continue;
        }

        console.log(`Updating ${studentsToUpdate.length} students with null session_id...`);
        const result = await Student.update(
            { session_id: activeSession.id },
            { where: { school_id: school.id, session_id: null }, paranoid: false }
        );
        console.log(`Updated ${result[0]} students successfully.`);
    }

    console.log('Finished updating null sessions.');
    process.exit(0);
}

fix().catch(err => {
    console.error(err);
    process.exit(1);
});
