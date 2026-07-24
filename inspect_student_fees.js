const Student = require('./src/models/Student');
const Class = require('./src/models/Class');
const School = require('./src/models/School');
const FeeMaster = require('./src/models/FeeMaster');
const FeeType = require('./src/models/FeeType');
const FeePayment = require('./src/models/FeePayment');
const { sequelize } = require('./src/config/database');
require('./src/models/associations')();

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        // Find Student2
        const student = await Student.findOne({
            where: { name: 'Student2' },
            include: [{ model: Class }]
        });
        
        if (!student) {
            console.log('Student2 not found');
            return;
        }
        
        console.log(`Student ID: ${student.id}, Name: ${student.name}, Class ID: ${student.class_id}, Class Name: ${student.Class?.name}, School ID: ${student.school_id}`);
        
        // Find School
        const school = await School.findByPk(student.school_id);
        console.log(`School ID: ${school.id}, Name: ${school.name}, month_wise_fee: ${school.month_wise_fee}, composition_wise_fee: ${school.composition_wise_fee}`);
        
        // Find FeeMasters for student's class
        const feeMasters = await FeeMaster.findAll({
            where: {
                class_id: student.class_id,
                school_id: student.school_id
            },
            include: [{ model: FeeType, as: 'feeType' }]
        });
        
        console.log(`FeeMasters for Class ${student.Class?.name}:`, feeMasters.length);
        for (const fm of feeMasters) {
            const payments = await FeePayment.findAll({
                where: {
                    student_id: student.id,
                    fee_master_id: fm.id
                }
            });
            console.log(` - ID: ${fm.id}, Type: ${fm.feeType?.name}, Amount: ${fm.amount}, Frequency: ${fm.fee_frequency}, Payments count: ${payments.length}`);
            payments.forEach(p => {
                console.log(`   * Payment ID: ${p.id}, Paid: ${p.amount_paid}, Discount: ${p.discount_amount}, Month: ${p.month}`);
            });
        }
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
