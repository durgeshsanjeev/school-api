const Exam = require('../models/Exam');
const Class = require('../models/Class');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const { Sequelize } = require('sequelize');

exports.createExam = async (req, res) => {
    try {
        const { school_id } = req.user;
        const { name, exam_type, date, start_time, end_time, class_id, section_id, subject_id, description, max_marks, min_marks } = req.body;

        if (!name || !exam_type || !date || !start_time || !end_time || !class_id || !subject_id) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        console.log('DEBUG: createExam payload:', req.body);
        const exam = await Exam.create({
            name,
            exam_type,
            date,
            start_time,
            end_time,
            class_id,
            section_id: section_id || null, // Handle '' or 0 or undefined as null
            subject_id,
            description,
            max_marks: max_marks || '100',
            min_marks: min_marks || '0',
            school_id: school_id,
            status: 'scheduled'
        });

        res.status(201).json({ message: 'Exam scheduled successfully', exam });
    } catch (error) {
        console.error('Create exam error:', error);
        res.status(500).json({ message: 'Failed to schedule exam', error: error.message, stack: error.stack });
    }
};

exports.getAllExams = async (req, res) => {
    try {
        const { school_id } = req.user;
        const { class_id, section_id, date, exam_type, subject_id, session_id } = req.query;

        // If user is a student, force them to see only their class exams
        let targetClassId = class_id;
        if (req.user.role === 'student') {
            targetClassId = req.user.class_id;
        }

        const where = { school_id };
        if (targetClassId) where.class_id = targetClassId;
        if (section_id) where.section_id = section_id;
        if (date) where.date = date;
        if (exam_type) where.exam_type = exam_type;
        if (subject_id) where.subject_id = subject_id;

        // Safety check: only filter by session_id if column exists
        if (session_id && Exam.rawAttributes.session_id) {
            where.session_id = session_id;
        }

        const exams = await Exam.findAll({
            where,
            include: [
                { model: Class, attributes: ['name'] },
                { model: Section, attributes: ['name'] },
                { model: Subject, attributes: ['name', 'code'] }
            ],
            order: [['date', 'ASC'], ['start_time', 'ASC']]
        });

        res.json(exams);
    } catch (error) {
        console.error('Get exams error:', error);
        res.status(500).json({ message: 'Failed to fetch exams', error: error.message });
    }
};

exports.getExamById = async (req, res) => {
    try {
        const { id } = req.params;
        const { school_id } = req.user;

        const exam = await Exam.findOne({
            where: { id, school_id },
            include: [
                { model: Class, attributes: ['name'] },
                { model: Section, attributes: ['name'] },
                { model: Subject, attributes: ['name', 'code'] }
            ]
        });

        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        res.json(exam);
    } catch (error) {
        console.error('Get exam by id error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.deleteExam = async (req, res) => {
    try {
        const { id } = req.params;
        const { school_id } = req.user;

        const exam = await Exam.findOne({ where: { id, school_id } });
        if (!exam) return res.status(404).json({ message: 'Exam not found' });

        await exam.destroy();
        res.json({ message: 'Exam deleted successfully' });
    } catch (error) {
        console.error('Delete exam error:', error);
        res.status(500).json({ message: 'Failed to delete exam' });
    }
};

exports.updateExam = async (req, res) => {
    try {
        const { id } = req.params;
        const { school_id } = req.user;
        const { name, exam_type, date, start_time, end_time, class_id, section_id, subject_id, description, max_marks, min_marks } = req.body;

        const exam = await Exam.findOne({ where: { id, school_id } });
        if (!exam) return res.status(404).json({ message: 'Exam not found' });

        await exam.update({
            name,
            exam_type,
            date,
            start_time,
            end_time,
            class_id,
            section_id: section_id || null,
            subject_id,
            description,
            max_marks: max_marks || '100',
            min_marks: min_marks || '0'
        });

        res.json({ message: 'Exam updated successfully', exam });
    } catch (error) {
        console.error('Update exam error:', error);
        res.status(500).json({ message: 'Failed to update exam', error: error.message });
    }
};
