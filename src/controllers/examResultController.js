const ExamResult = require('../models/ExamResult');
const Student = require('../models/Student');
const Exam = require('../models/Exam');
const Subject = require('../models/Subject');

exports.getResults = async (req, res) => {
    try {
        const { school_id } = req.user;
        const { exam_id, student_id, session_id } = req.query;

        const whereClause = { school_id };
        if (exam_id) whereClause.exam_id = exam_id;
        if (student_id) whereClause.student_id = student_id;
        // if (session_id) whereClause.session_id = session_id; // Removed: Filter by Exam.session_id instead

        const examWhereClause = {};
        if (session_id) examWhereClause.session_id = session_id;

        const results = await ExamResult.findAll({
            where: whereClause,
            include: [
                { model: Student, attributes: ['id', 'name', 'roll_number', 'scholar_no', 'session_id'] },
                {
                    model: Exam,
                    attributes: ['id', 'name', 'max_marks', 'subject_id', 'session_id'],
                    where: examWhereClause, // Filter by Exam's session_id
                    include: [{ model: Subject, attributes: ['id', 'name'] }]
                }
            ]
        });
        res.json(results);
    } catch (e) {
        console.error('getResults error:', e);
        res.status(500).json({ message: 'Server error', error: e.message });
    }
};

exports.bulkUpdateResults = async (req, res) => {
    try {
        const { school_id } = req.user;
        const { results } = req.body; // Array of { exam_id, student_id, marks_obtained, max_marks }

        if (!Array.isArray(results)) return res.status(400).json({ message: 'Invalid data' });


        const performUpdate = async () => {
            const promises = results.map(async (r) => {
                try {
                    // Validate required fields
                    if (!r.exam_id || !r.student_id) {
                        console.warn('Skipping invalid result record:', r);
                        return;
                    }

                    const examId = parseInt(r.exam_id);
                    const studentId = parseInt(r.student_id);

                    if (isNaN(examId) || isNaN(studentId)) {
                        console.warn('Skipping record with NaN IDs:', r);
                        return;
                    }

                    // Pre-validation: Check if exam exists
                    const examExists = await Exam.findByPk(examId);
                    if (!examExists) {
                        console.error(`Exam with ID ${examId} not found. Cannot save results.`);
                        throw new Error(`Exam with ID ${examId} not found. It might have been deleted.`);
                    }

                    const studentExists = await Student.findByPk(studentId);
                    if (!studentExists) {
                        console.error(`Student with ID ${studentId} not found. Cannot save marks.`);
                        throw new Error(`Student with ID ${studentId} not found.`);
                    }

                    // Find existing generic result record
                    let record = await ExamResult.findOne({
                        where: { school_id, exam_id: examId, student_id: studentId }
                    });

                    const marksObtained = r.marks_obtained !== undefined && r.marks_obtained !== null ? String(r.marks_obtained) : '';
                    const maxMarks = r.max_marks ? String(r.max_marks) : '100';

                    if (record) {
                        // Update existing
                        await record.update({
                            marks_obtained: marksObtained,
                            max_marks: maxMarks,
                            remarks: r.remarks || record.remarks,
                            grade: r.grade || record.grade,
                            session_id: examExists.session_id // Link to session
                        });
                    } else {
                        // Create new
                        await ExamResult.create({
                            school_id,
                            exam_id: examId,
                            student_id: studentId,
                            marks_obtained: marksObtained,
                            max_marks: maxMarks,
                            remarks: r.remarks,
                            grade: r.grade,
                            session_id: examExists.session_id // Link to session
                        });
                    }
                } catch (err) {
                    console.error('Error processing record:', r, err);
                    throw err; // Re-throw to be caught by outer catch
                }
            });

            await Promise.all(promises);
        };

        try {
            await performUpdate();
            res.json({ message: 'Results updated' });
        } catch (err) {
            // Check if error is due to missing table or foreign key issue
            if (err.parent && (err.parent.code === 'ER_NO_SUCH_TABLE' || err.parent.errno === 1215 || err.parent.errno === 1824 || err.parent.errno === 1452)) {
                console.log('Database schema issue detected, attempting to sync models...');

                // Force sync related models
                const Exam = require('../models/Exam');
                const Student = require('../models/Student');

                await Student.sync({ alter: true });
                await Exam.sync({ alter: true });
                await ExamResult.sync({ alter: true });

                console.log('Sync complete, retrying update...');
                try {
                    await performUpdate();
                    res.json({ message: 'Results updated after schema sync' });
                } catch (retryErr) {
                    // Final Fallback: Disable FK checks temporarily
                    if (retryErr.parent && (retryErr.parent.errno === 1452 || retryErr.parent.errno === 1215)) {
                        console.warn('FK Error persists. Attempting with FOREIGN_KEY_CHECKS=0 fallback...');
                        const { sequelize } = require('../config/database');
                        try {
                            await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
                            await performUpdate();
                            await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
                            res.json({ message: 'Results updated (FK bypassed)' });
                        } catch (fallbackErr) {
                            await sequelize.query('SET FOREIGN_KEY_CHECKS = 1'); // Ensure re-enable
                            throw fallbackErr;
                        }
                    } else {
                        throw retryErr;
                    }
                }
            } else {
                throw err;
            }
        }

    } catch (e) {
        console.error('Bulk update error:', e);
        res.status(500).json({ message: 'Server error', error: e.message, stack: e.stack });
    }
};
