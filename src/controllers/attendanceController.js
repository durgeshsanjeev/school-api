const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Class = require('../models/Class');
const Section = require('../models/Section');
const School = require('../models/School');
const Session = require('../models/Session');
const { Op } = require('sequelize');
const { sequelize } = require('../config/database');

exports.markAttendance = async (req, res) => {
    try {
        const { date, class_id, section_id, attendanceData } = req.body;
        // attendanceData: [{ student_id: 1, status: 'present', remarks: '' }, ...]

        if (!date || !class_id || !attendanceData || !Array.isArray(attendanceData)) {
            return res.status(400).json({ message: 'Invalid data provided' });
        }

        const school_id = req.user.school_id;

        // Optional: Get active session (Safely)
        let session_id = null;
        try {
            const session = await Session.findOne({
                where: { school_id, status: 'active' }
            });
            session_id = session ? session.id : null;
        } catch (err) {
            console.warn('Warning: Could not fetch session', err.message);
        }

        const records = attendanceData.map(item => ({
            school_id,
            class_id,
            section_id: section_id || null,
            student_id: item.student_id,
            session_id: session_id,
            date,
            status: item.status,
            remarks: item.remarks
        }));

        // Bulk create or update
        // We use bulkCreate with updateOnDuplicate for efficiency
        await Attendance.bulkCreate(records, {
            updateOnDuplicate: ['status', 'remarks', 'updatedAt']
        });

        res.status(200).json({ message: 'Attendance marked successfully' });
    } catch (error) {
        console.error('Mark Attendance Error:', error);
        res.status(500).json({ message: 'Internal server error', error: error.message });
    }
};

exports.getAttendanceByClassDate = async (req, res) => {
    try {
        const { class_id, section_id, date } = req.query;
        const school_id = req.user.school_id;

        if (!class_id || !date) {
            return res.status(400).json({ message: 'Class ID and Date are required' });
        }

        const whereClause = {
            school_id,
            class_id,
            date
        };

        if (section_id) {
            whereClause.section_id = section_id;
        }

        const attendance = await Attendance.findAll({
            where: whereClause,
            include: [
                {
                    model: Student,
                    attributes: ['id', 'name', 'admission_no', 'roll_number']
                }
            ]
        });

        res.status(200).json(attendance);

    } catch (error) {
        console.error('Get Attendance Error:', error);
        res.status(500).json({ message: 'Internal server error', error: error.message });
    }
};

exports.getStudentAttendanceReport = async (req, res) => {
    try {
        const { student_id, month, year } = req.query;
        const school_id = req.user.school_id;

        if (!student_id) {
            return res.status(400).json({ message: 'Student ID is required' });
        }

        let dateFilter = {};
        if (month && year) {
            const startDate = new Date(year, month - 1, 1);
            const endDate = new Date(year, month, 0);

            // Format dates as YYYY-MM-DD for DATEONLY comparison
            const formatDate = (d) => d.toISOString().split('T')[0];

            dateFilter = {
                [Op.between]: [formatDate(startDate), formatDate(endDate)]
            };
        } else if (year) {
            const startDate = new Date(year, 0, 1);
            const endDate = new Date(year, 11, 31);
            const formatDate = (d) => d.toISOString().split('T')[0];
            dateFilter = {
                [Op.between]: [formatDate(startDate), formatDate(endDate)]
            };
        }

        const attendance = await Attendance.findAll({
            where: {
                school_id,
                student_id,
                ...(month || year ? { date: dateFilter } : {})
            },
            order: [['date', 'ASC']]
        });

        // Calculate summary
        const summary = {
            total: attendance.length,
            present: attendance.filter(a => a.status === 'present').length,
            absent: attendance.filter(a => a.status === 'absent').length,
            late: attendance.filter(a => a.status === 'late').length,
            half_day: attendance.filter(a => a.status === 'half-day').length,
            holiday: attendance.filter(a => a.status === 'holiday').length
        };

        res.status(200).json({ attendance, summary });
    } catch (error) {
        console.error('Student Attendance Report Error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};
exports.getSchoolDailyAttendanceReport = async (req, res) => {
    try {
        const { date } = req.query;
        const school_id = req.user.school_id;

        if (!date) {
            return res.status(400).json({ message: 'Date is required' });
        }

        const report = await sequelize.query(`
            SELECT
                c.id as class_id,
                c.name as class_name,
                c.class_teacher_id,
                u.name as class_teacher_name,
                s.id as section_id,
                s.name as section_name,
                s.class_teacher_id as section_teacher_id,
                us.name as section_teacher_name,
                COUNT(st.id) as total_students,
                SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
                SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
                SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) as late_count,
                SUM(CASE WHEN a.status = 'half-day' THEN 1 ELSE 0 END) as half_day_count,
                COUNT(a.id) as marked_count
            FROM classes c
            LEFT JOIN users u ON c.class_teacher_id = u.id
            LEFT JOIN sections s ON s.class_id = c.id
            LEFT JOIN users us ON s.class_teacher_id = us.id
            LEFT JOIN students st ON st.class_id = c.id AND (st.section_id = s.id OR (s.id IS NULL AND st.section_id IS NULL)) AND st.status = 'active'
            LEFT JOIN attendances a ON a.student_id = st.id AND a.date = :date
            WHERE (c.school_id = :school_id OR c.school_id = 1)
            GROUP BY c.id, c.name, u.name, c.class_teacher_id, s.id, s.name, us.name, s.class_teacher_id
            ORDER BY c.name, s.name
        `, {
            replacements: { school_id, date },
            type: sequelize.QueryTypes.SELECT
        });

        res.status(200).json(report);
    } catch (error) {
        console.error('School Daily Attendance Report Error:', error);
        // Fallback if column missing (safe failover)
        if (error.original && error.original.code === 'ER_BAD_FIELD_ERROR') {
            // Re-run without teacher columns
            try {
                const { date } = req.query;
                const school_id = req.user.school_id;
                const report = await sequelize.query(`
                    SELECT
                        c.id as class_id,
                        c.name as class_name,
                        s.id as section_id,
                        s.name as section_name,
                        COUNT(st.id) as total_students,
                        SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
                        SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
                        SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) as late_count,
                        SUM(CASE WHEN a.status = 'half-day' THEN 1 ELSE 0 END) as half_day_count,
                        COUNT(a.id) as marked_count
                    FROM classes c
                    LEFT JOIN sections s ON s.class_id = c.id
                    LEFT JOIN students st ON st.class_id = c.id AND (st.section_id = s.id OR (s.id IS NULL AND st.section_id IS NULL)) AND st.status = 'active'
                    LEFT JOIN attendances a ON a.student_id = st.id AND a.date = :date
                    WHERE (c.school_id = :school_id OR c.school_id = 1)
                    GROUP BY c.id, c.name, s.id, s.name
                    ORDER BY c.name, s.name
                `, {
                    replacements: { school_id, date },
                    type: sequelize.QueryTypes.SELECT
                });
                return res.status(200).json(report);
            } catch (err) {
                console.error('School Daily Attendance Report Fallback Error:', err);
                return res.status(500).json({ message: 'Internal server error during fallback' });
            }
        }
        res.status(500).json({ message: 'Internal server error', error: error.message, original: error.original });
    }
};
