const Student = require('../models/Student');
const Class = require('../models/Class');
const Section = require('../models/Section');
const School = require('../models/School');
const User = require('../models/User');
const FeePayment = require('../models/FeePayment');
const Exam = require('../models/Exam');
const Attendance = require('../models/Attendance');
const FeeMaster = require('../models/FeeMaster');
const CustomSubject = require('../models/Subject');
const Session = require('../models/Session');
const { Op, Sequelize } = require('sequelize');
const { sequelize } = require('../config/database');
const cache = require('../utils/cache');

const DASHBOARD_CACHE_TTL = 120; // 2 minutes

exports.getTeacherStats = async (req, res) => {
    try {
        const { id: teacherId, school_id } = req.user;

        // Find teacher's assigned class (via class_teacher_id on Class)
        const assignedClass = await Class.findOne({
            where: { class_teacher_id: teacherId },
            attributes: ['id', 'name']
        });

        // Find teacher's assigned section (via class_teacher_id on Section)
        const assignedSection = await Section.findOne({
            where: { class_teacher_id: teacherId },
            attributes: ['id', 'name', 'class_id'],
            include: [{ model: Class, attributes: ['id', 'name'] }]
        });

        // Determine which class to use for student/fee lookup
        let classId = null;
        let sectionId = null;
        let assignedClassName = null;
        let assignedSectionName = null;

        if (assignedSection) {
            classId = assignedSection.class_id;
            sectionId = assignedSection.id;
            assignedClassName = assignedSection.Class ? assignedSection.Class.name : null;
            assignedSectionName = assignedSection.name;
        } else if (assignedClass) {
            classId = assignedClass.id;
            assignedClassName = assignedClass.name;
        }

        // Count students in assigned class/section
        let studentWhere = { school_id, status: 'active' };
        if (sectionId) {
            studentWhere.section_id = sectionId;
        } else if (classId) {
            studentWhere.class_id = classId;
        }

        const { session_id } = req.query;
        let selectedSession = null;
        if (session_id) {
            selectedSession = await Session.findOne({ where: { school_id, id: session_id } });
        }
        if (!selectedSession) {
            selectedSession = await Session.findOne({ where: { school_id, status: 'active' } });
        }
        const sessionFilter = selectedSession ? { session_id: selectedSession.id } : {};
        let studentSessionFilter = {};
        if (selectedSession) {
            if (selectedSession.status === 'active') {
                studentSessionFilter = {
                    [Op.or]: [
                        { session_id: selectedSession.id },
                        { session_id: null }
                    ]
                };
            } else {
                studentSessionFilter = { session_id: selectedSession.id };
            }
        }

        const totalStudents = classId ? await Student.count({ where: { ...studentWhere, ...studentSessionFilter } }) : 0;

        // Calculate total due fees for students in that class/section
        let totalDueFees = 0;
        if (classId) {
            // Total fee structure for the class and current session
            const feeStructure = await FeeMaster.findAll({ 
                where: { 
                    class_id: classId,
                    school_id,
                    ...sessionFilter
                } 
            });

            // Calculate total expected fee per student based on frequency
            const totalExpectedPerStudent = feeStructure.reduce((sum, fee) => {
                const multiplier = fee.fee_frequency === 'monthly' ? 12 : 1;
                return sum + (parseFloat(fee.amount || 0) * multiplier);
            }, 0);

            // Get all student IDs in this class/section
            const studentsInClass = await Student.findAll({
                where: { ...studentWhere, ...studentSessionFilter },
                attributes: ['id']
            });
            const studentIds = studentsInClass.map(s => s.id);

            // Total paid/discounted by all students for this session
            let totalPaid = 0;
            if (studentIds.length > 0) {
                const paidResult = await FeePayment.sum('amount_paid', {
                    where: { student_id: { [Op.in]: studentIds } },
                    include: selectedSession ? [{
                        model: FeeMaster,
                        as: 'feeStructure',
                        where: { session_id: selectedSession.id },
                        attributes: []
                    }] : []
                });
                const discountResult = await FeePayment.sum('discount_amount', {
                    where: { student_id: { [Op.in]: studentIds } },
                    include: selectedSession ? [{
                        model: FeeMaster,
                        as: 'feeStructure',
                        where: { session_id: selectedSession.id },
                        attributes: []
                    }] : []
                });
                totalPaid = parseFloat(paidResult || 0) + parseFloat(discountResult || 0);
            }

            // Due = (fee per student * number of students) - total paid
            const totalExpected = totalExpectedPerStudent * studentsInClass.length;
            totalDueFees = Math.max(0, totalExpected - totalPaid);
        }

        // Fetch school currency
        const school = await School.findByPk(school_id, {
            attributes: ['name'],
            include: [{
                model: require('../models/Currency'),
                attributes: ['symbol', 'code']
            }]
        });

        let currencySymbol = school?.Currency?.symbol;
        let currencyCode = school?.Currency?.code;

        if (!currencySymbol || !currencyCode) {
            try {
                const setting = await require('../models/Setting').findOne({ where: { key: 'system.default_currency', scope: 'global' } });
                if (setting && setting.value) {
                    const parsed = JSON.parse(setting.value);
                    if (!currencySymbol) currencySymbol = parsed.symbol;
                    if (!currencyCode) currencyCode = parsed.code;
                }
            } catch (e) {
                console.error('Failed to resolve default currency setting:', e);
            }
        }

        res.json({
            assignedClassName,
            assignedSectionName,
            totalStudents,
            totalDueFees,
            currencySymbol: currencySymbol || '₹',
            currencyCode: currencyCode || 'INR',
            isClassTeacher: !!(assignedClass || assignedSection)
        });

    } catch (error) {
        console.error('Get teacher stats error:', error);
        res.status(500).json({ message: 'Failed to fetch teacher dashboard stats' });
    }
};

exports.getSchoolAdminStats = async (req, res) => {
    try {
        const { sequelize } = require('../config/database');
        await sequelize.query("ALTER TABLE students ADD COLUMN udise_data TEXT NULL;").catch(err => {
            // Ignore if column exists
        });
    } catch (err) {}

    try {
        const { school_id, role } = req.user;

        if ((role !== 'school_admin' && role !== 'staff') || !school_id) {
            return res.status(403).json({ message: 'Unauthorized. This endpoint is for School Admins and Staff.' });
        }

        const { session_id } = req.query;
        let selectedSession = null;
        if (session_id) {
            selectedSession = await Session.findOne({ where: { school_id, id: session_id } });
        }
        if (!selectedSession) {
            selectedSession = await Session.findOne({ where: { school_id, status: 'active' } });
        }

        // Serve from cache if available
        const cacheKey = selectedSession 
            ? `dashboard_school_${school_id}_session_${selectedSession.id}`
            : `dashboard_school_${school_id}`;
        const cached = cache.get(cacheKey);
        if (cached) return res.json(cached);

        const sessionFilter = selectedSession ? { session_id: selectedSession.id } : {};
        let studentSessionFilter = {};
        if (selectedSession) {
            if (selectedSession.status === 'active') {
                studentSessionFilter = {
                    [Op.or]: [
                        { session_id: selectedSession.id },
                        { session_id: null }
                    ]
                };
            } else {
                studentSessionFilter = { session_id: selectedSession.id };
            }
        }

        // Fetch ALL data in parallel to minimize round-trips
        const [
            studentCount, 
            teacherCount, 
            staffCount, 
            classCount, 
            totalPaidFees,
            totalDiscountFees,
            feesDiscountCount,
            studentCountsByClass,
            feeStructures,
            school,
            recentStudents
        ] = await Promise.all([
            Student.count({ where: { school_id, status: 'active', ...studentSessionFilter } }),
            User.count({ where: { school_id, role: 'teacher' } }),
            User.count({ where: { school_id, role: 'staff' } }),
            Class.count({ where: { school_id } }),
            FeePayment.sum('amount_paid', { 
                where: { school_id },
                include: selectedSession ? [{
                    model: FeeMaster,
                    as: 'feeStructure',
                    where: { session_id: selectedSession.id },
                    attributes: []
                }] : []
            }),
            FeePayment.sum('discount_amount', { 
                where: { school_id },
                include: selectedSession ? [{
                    model: FeeMaster,
                    as: 'feeStructure',
                    where: { session_id: selectedSession.id },
                    attributes: []
                }] : []
            }),
            FeePayment.count({
                where: {
                    school_id,
                    discount_amount: { [Op.gt]: 0 }
                },
                include: selectedSession ? [{
                    model: FeeMaster,
                    as: 'feeStructure',
                    where: { session_id: selectedSession.id }
                }] : []
            }),
            Student.findAll({
                where: { school_id, status: 'active', ...studentSessionFilter },
                attributes: ['class_id', [Sequelize.fn('COUNT', Sequelize.col('id')), 'count']],
                group: ['class_id'],
                raw: true
            }),
            FeeMaster.findAll({ where: { school_id, ...sessionFilter }, raw: true }),
            School.findByPk(school_id, {
                attributes: ['name', 'status'],
                include: [{
                    model: require('../models/Currency'),
                    attributes: ['symbol', 'code']
                }]
            }),
            Student.findAll({
                where: { school_id, ...studentSessionFilter },
                limit: 5,
                order: [['createdAt', 'DESC']],
                include: [
                    { model: Class, attributes: ['name'] },
                    { model: Section, attributes: ['name'] }
                ]
            })
        ]);

        // Process Due Fees calculation in memory
        const classStudentMap = {};
        studentCountsByClass.forEach(item => {
            const cid = item.class_id;
            if (cid != null) {
                classStudentMap[cid] = parseInt(item.count);
            }
        });

        let estimatedTotalRevenue = 0;
        feeStructures.forEach(fee => {
            const count = classStudentMap[fee.class_id] || 0;
            const multiplier = fee.fee_frequency === 'monthly' ? 12 : 1;
            estimatedTotalRevenue += parseFloat(fee.amount || 0) * multiplier * count;
        });

        const totalClearedFees = parseFloat(totalPaidFees || 0) + parseFloat(totalDiscountFees || 0);
        const totalDueFees = Math.max(0, estimatedTotalRevenue - totalClearedFees);

        let currencySymbol = school?.Currency?.symbol;
        let currencyCode = school?.Currency?.code;

        if (!currencySymbol || !currencyCode) {
            try {
                const setting = await require('../models/Setting').findOne({ where: { key: 'system.default_currency', scope: 'global' } });
                if (setting && setting.value) {
                    const parsed = JSON.parse(setting.value);
                    if (!currencySymbol) currencySymbol = parsed.symbol;
                    if (!currencyCode) currencyCode = parsed.code;
                }
            } catch (e) {
                console.error('Failed to resolve default currency setting:', e);
            }
        }

        const result = {
            schoolName: school ? school.name : 'School',
            currencySymbol: currencySymbol || '$',
            currencyCode: currencyCode || 'USD',
            totalStudents: studentCount,
            totalTeachers: teacherCount,
            totalStaff: staffCount,
            totalClasses: classCount,
            feesCollected: totalPaidFees || 0,
            totalDueFees: Math.round(totalDueFees * 100) / 100,
            feesDiscountCount: feesDiscountCount || 0,
            recentStudents: recentStudents
        };

        cache.set(cacheKey, result, DASHBOARD_CACHE_TTL);
        res.json(result);

    } catch (error) {
        console.error('Get school admin stats error:', error);
        res.status(500).json({ message: 'Failed to fetch dashboard stats' });
    }
};

exports.getSuperAdminStats = async (req, res) => {
    try {
        const { role } = req.user;
        if (role !== 'super_admin' && role !== 'owner') {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        let whereClause = {};
        if (role === 'owner') {
            whereClause.owner_id = req.user.id;
        }

        const totalSchools = await School.count({ where: whereClause });
        const totalStudents = await Student.count({
            include: [{
                model: School,
                where: whereClause
            }]
        });

        res.json({
            totalSchools,
            totalStudents,
            totalRevenue: 0, // Placeholder
        });
    } catch (error) {
        console.error('Get super admin stats error:', error);
        res.status(500).json({ message: 'Failed to fetch dashboard stats' });
    }
};
exports.getStudentStats = async (req, res) => {
    try {
        const { id, role } = req.user;
        if (role !== 'student' && role !== 'parent') {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        const student = await Student.findByPk(id, { attributes: ['id', 'name', 'class_id', 'school_id'] });
        if (!student) return res.status(404).json({ message: 'Student not found' });

        const { session_id } = req.query;
        let selectedSession = null;
        if (session_id) {
            selectedSession = await Session.findOne({ where: { school_id: student.school_id, id: session_id } });
        }
        if (!selectedSession) {
            selectedSession = await Session.findOne({ where: { school_id: student.school_id, status: 'active' } });
        }

        const cacheKey = selectedSession 
            ? `dashboard_student_${id}_session_${selectedSession.id}`
            : `dashboard_student_${id}`;
        const cached = cache.get(cacheKey);
        if (cached) return res.json(cached);

        const now = new Date();
        const sessionFilter = selectedSession ? { session_id: selectedSession.id } : {};

        // Run all DB queries in parallel instead of sequentially
        const [
            totalAttendance,
            presentAttendance,
            nextExam,
            feeStructure,
            totalPaid
        ] = await Promise.all([
            Attendance.count({ where: { student_id: id, ...sessionFilter } }),
            Attendance.count({ where: { student_id: id, status: 'present', ...sessionFilter } }),
            Exam.findOne({
                where: { class_id: student.class_id, date: { [Op.gte]: now }, ...sessionFilter },
                include: [{ model: CustomSubject, attributes: ['name'] }],
                order: [['date', 'ASC']]
            }),
            FeeMaster.findAll({ where: { class_id: student.class_id, school_id: student.school_id, ...sessionFilter } }),
            FeePayment.sum('amount_paid', { 
                where: { student_id: id },
                include: selectedSession ? [{
                    model: FeeMaster,
                    as: 'feeStructure',
                    where: { session_id: selectedSession.id },
                    attributes: []
                }] : []
            })
        ]);

        const totalFeeAmount = feeStructure.reduce((sum, fee) => sum + parseFloat(fee.amount || 0), 0);
        const paidAmount = totalPaid || 0;
        const attendancePercentage = totalAttendance > 0 ? Math.round((presentAttendance / totalAttendance) * 100) : 0;

        const nextDueFee = feeStructure
            .filter(f => new Date(f.due_date) >= now)
            .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))[0];

        const result = {
            studentName: student.name,
            attendance: {
                percentage: attendancePercentage,
                status: attendancePercentage >= 75 ? 'Good Standing' : 'Low Attendance'
            },
            nextExam: nextExam ? {
                subject: nextExam.Subject ? nextExam.Subject.name : 'Unknown',
                date: nextExam.date
            } : null,
            feeStatus: {
                status: paidAmount >= totalFeeAmount ? 'Paid' : 'Pending',
                dueDate: nextDueFee ? nextDueFee.due_date : null,
                amountPending: Math.max(0, totalFeeAmount - paidAmount)
            },
            notices: [
                { title: 'Summer Vacation Announced', message: 'School will remain closed from 15th May to 30th June.' },
                { title: 'Sports Day Registration', message: 'Contact your class teacher.' }
            ]
        };

        cache.set(cacheKey, result, DASHBOARD_CACHE_TTL);
        res.json(result);

    } catch (error) {
        console.error('Get student stats error:', error);
        res.status(500).json({ message: 'Failed to fetch student stats' });
    }
};

exports.getDashboardStats = async (req, res) => {
    const { role } = req.user;
    if (role === 'super_admin' || role === 'owner') {
        return exports.getSuperAdminStats(req, res);
    } else if (role === 'student' || role === 'parent') {
        return exports.getStudentStats(req, res);
    } else if (role === 'teacher') {
        return exports.getTeacherStats(req, res);
    } else {
        return exports.getSchoolAdminStats(req, res);
    }
};
