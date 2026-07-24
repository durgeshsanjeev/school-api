const SubjectAssignment = require('../models/SubjectAssignment');
const Class = require('../models/Class');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const User = require('../models/User');

exports.getAllAssignments = async (req, res) => {
    try {
        const { school_id } = req.user;
        const { teacher_id, class_id, section_id } = req.query;

        const whereClause = { school_id };
        if (teacher_id) whereClause.teacher_id = teacher_id;
        if (class_id) whereClause.class_id = class_id;
        if (section_id) whereClause.section_id = section_id;

        const assignments = await SubjectAssignment.findAll({
            where: whereClause,
            include: [
                { model: Class, attributes: ['id', 'name'] },
                { model: Section, attributes: ['id', 'name'] },
                { model: Subject, attributes: ['id', 'name'] },
                { model: User, as: 'teacher', attributes: ['id', 'name'] }
            ]
        });

        res.json(assignments);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.createAssignment = async (req, res) => {
    try {
        if (!req.user) {
            return res.status(500).json({ message: "Internal Error: User context missing" });
        }
        const { school_id } = req.user;
        const { class_id, section_id, subject_id, teacher_id, show_in_report_card } = req.body;

        if (!class_id || !section_id || !subject_id || !teacher_id) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        // Check if already exists
        const existing = await SubjectAssignment.findOne({
            where: { school_id, class_id, section_id, subject_id }
        });

        if (existing) {
            // Update teacher
            existing.teacher_id = teacher_id;
            if (show_in_report_card !== undefined) existing.show_in_report_card = show_in_report_card;
            await existing.save();
            return res.json(existing);
        }

        const newAssignment = await SubjectAssignment.create({
            school_id, class_id, section_id, subject_id, teacher_id,
            show_in_report_card: show_in_report_card !== undefined ? show_in_report_card : true
        });

        res.status(201).json(newAssignment);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error', error: error.message, stack: error.stack });
    }
};

exports.updateAssignment = async (req, res) => {
    try {
        const { id } = req.params;
        const assignment = await SubjectAssignment.findByPk(id);

        if (!assignment) return res.status(404).json({ message: 'Not found' });
        if (assignment.school_id !== req.user.school_id) return res.status(403).json({ message: 'Unauthorized' });

        const { class_id, section_id, subject_id, teacher_id, show_in_report_card } = req.body;

        if (class_id) assignment.class_id = class_id;
        if (section_id) assignment.section_id = section_id;
        if (subject_id) assignment.subject_id = subject_id;
        if (teacher_id) assignment.teacher_id = teacher_id;
        if (show_in_report_card !== undefined) assignment.show_in_report_card = show_in_report_card;

        await assignment.save();
        res.json({ message: 'Updated successfully', assignment });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.deleteAssignment = async (req, res) => {
    try {
        const { id } = req.params;
        const assignment = await SubjectAssignment.findByPk(id);

        if (!assignment) return res.status(404).json({ message: 'Not found' });
        if (assignment.school_id !== req.user.school_id) return res.status(403).json({ message: 'Unauthorized' });

        await assignment.destroy();
        res.json({ message: 'Deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};
