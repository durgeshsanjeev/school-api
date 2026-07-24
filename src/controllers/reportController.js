const Student = require('../models/Student');
const Class = require('../models/Class');
const Section = require('../models/Section');
const FeePayment = require('../models/FeePayment');
const FeeMaster = require('../models/FeeMaster');
const School = require('../models/School');
const Currency = require('../models/Currency');
const { Sequelize, Op } = require('sequelize');

exports.getClassReport = async (req, res) => {
    try {
        const { class_id } = req.params;
        const school_id = req.user.school_id;

        if (!class_id) {
            return res.status(400).json({ message: 'Class ID is required' });
        }

        // Debug: Find by ID first to see if it exists at all
        const classData = await Class.findByPk(class_id);

        if (!classData) {
            console.log(`Class ${class_id} not found in DB`);
            return res.status(404).json({ message: 'Class not found' });
        }

        // Check permissions: Owner/Super Admin can view all, others must match school_id
        console.log('Report Debug:', {
            userRole: req.user.role,
            userSchoolId: req.user.school_id,
            classSchoolId: classData.school_id
        });

        const isOwnerOrSuper = req.user.role === 'owner' || req.user.role === 'super_admin';
        let isAuthorized = isOwnerOrSuper || classData.school_id === school_id;

        // Special check for teachers: Allow if they are assigned to this class or any of its sections
        if (!isAuthorized && req.user.role === 'teacher') {
            const assignedClass = await Class.findOne({
                where: {
                    id: class_id,
                    [Op.or]: [
                        { class_teacher_id: req.user.id },
                        Sequelize.literal(`id IN (SELECT class_id FROM sections WHERE class_teacher_id = ${req.user.id})`)
                    ]
                }
            });
            if (assignedClass) isAuthorized = true;
        }

        if (!isAuthorized) {
            return res.status(403).json({ message: 'Unauthorized: You do not have access to this class report' });
        }

        // 1. Student Stats
        const students = await Student.findAll({
            where: { class_id, status: 'active' }
        });

        const totalStudents = students.length;
        const boys = students.filter(s => (s.gender || '').toLowerCase() === 'male').length;
        const girls = students.filter(s => (s.gender || '').toLowerCase() === 'female').length;

        // 2. Section Stats
        const sections = await Section.findAll({ where: { class_id } });
        const sectionStats = await Promise.all(sections.map(async (sec) => {
            const count = await Student.count({ where: { section_id: sec.id, status: 'active' } });
            return { name: sec.name, count };
        }));

        // 3. Fee Stats
        const feeMasters = await FeeMaster.findAll({ where: { class_id, school_id: classData.school_id } });

        let totalExpected = 0;
        let totalCollected = 0;

        for (const fee of feeMasters) {
            totalExpected += (parseFloat(fee.amount) || 0) * totalStudents;
        }

        const studentIds = students.map(s => s.id);

        if (studentIds.length > 0) {
            const payments = await FeePayment.findAll({
                where: {
                    student_id: { [Op.in]: studentIds },
                    status: 'paid'
                },
                attributes: [[Sequelize.fn('SUM', Sequelize.col('amount_paid')), 'total']]
            });
            totalCollected = parseFloat(payments[0]?.dataValues?.total) || 0;
        }

        // Fetch currency
        const school = await School.findByPk(classData.school_id, {
            include: [{ model: Currency, attributes: ['symbol'] }]
        });

        let currencySymbol = school?.Currency?.symbol;
        if (!currencySymbol) {
            try {
                const setting = await require('../models/Setting').findOne({ where: { key: 'system.default_currency', scope: 'global' } });
                if (setting && setting.value) {
                    const parsed = JSON.parse(setting.value);
                    currencySymbol = parsed.symbol;
                }
            } catch (e) {
                console.error('Failed to resolve default currency symbol for report:', e);
            }
        }

        res.json({
            class_name: classData.name,
            total_students: totalStudents,
            boys,
            girls,
            sections: sectionStats,
            fees: {
                expected: totalExpected,
                collected: totalCollected,
                pending: totalExpected - totalCollected,
                currency: currencySymbol || '₹'
            }
        });

    } catch (error) {
        console.error('Get class report error:', error);
        res.status(500).json({ message: 'Failed to fetch class report' });
    }
};
