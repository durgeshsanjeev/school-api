const { connectDB } = require('../src/config/database');
const initAssociations = require('../src/models/associations');
const Session = require('../src/models/Session');
const Student = require('../src/models/Student');
const FeeMaster = require('../src/models/FeeMaster');
const FeePayment = require('../src/models/FeePayment');
const School = require('../src/models/School');
const FeeType = require('../src/models/FeeType');

async function main() {
    await connectDB();
    initAssociations();

    const schools = await School.findAll();
    console.log("=== Schools ===");
    schools.forEach(s => {
        console.log(`ID: ${s.id}, Name: ${s.name}`);
    });

    const targetSchoolId = 4; // school3

    console.log(`\n=== Sessions for School ${targetSchoolId} ===`);
    const sessions = await Session.findAll({ where: { school_id: targetSchoolId } });
    sessions.forEach(s => {
        console.log(`ID: ${s.id}, Code: ${s.session_code}, Status: ${s.status}, Years: ${s.start_year}-${s.end_year}`);
    });

    const activeSession = sessions.find(s => s.status === 'active');
    console.log(`\nActive Session:`, activeSession ? `ID: ${activeSession.id}, Code: ${activeSession.session_code}` : 'None');

    console.log(`\n=== Students for School ${targetSchoolId} ===`);
    const students = await Student.findAll({ where: { school_id: targetSchoolId }, paranoid: false });
    console.log(`Total Students (including deleted): ${students.length}`);
    const activeStudents = students.filter(s => s.status === 'active' && s.deletedAt === null);
    console.log(`Active (non-deleted) Students: ${activeStudents.length}`);
    activeStudents.forEach(s => {
        console.log(`- ID: ${s.id}, Name: ${s.name}, Class ID: ${s.class_id}, Session ID: ${s.session_id}, Deleted: ${!!s.deletedAt}`);
    });

    console.log(`\n=== Fee Masters for School ${targetSchoolId} ===`);
    const feeMasters = await FeeMaster.findAll({
        where: { school_id: targetSchoolId },
        include: [{ model: FeeType, as: 'feeType', attributes: ['name'] }]
    });
    feeMasters.forEach(fm => {
        console.log(`- ID: ${fm.id}, Type: ${fm.feeType?.name}, Class ID: ${fm.class_id}, Session ID: ${fm.session_id}, Amount: ${fm.amount}, Frequency: ${fm.fee_frequency}`);
    });

    console.log(`\n=== Fee Payments for School ${targetSchoolId} ===`);
    const payments = await FeePayment.findAll({ where: { school_id: targetSchoolId } });
    console.log(`Total Payments: ${payments.length}`);
    let totalPaidSum = 0;
    payments.forEach(p => {
        console.log(`- ID: ${p.id}, Student ID: ${p.student_id}, Fee Master ID: ${p.fee_master_id}, Paid: ${p.amount_paid}, Discount: ${p.discount_amount}`);
        totalPaidSum += parseFloat(p.amount_paid || 0);
    });
    console.log(`Sum of payments: ${totalPaidSum}`);

    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
