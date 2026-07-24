const { sequelize } = require('../config/database');
const SubjectAssignment = require('../models/SubjectAssignment');
const Timetable = require('../models/Timetable');
const Class = require('../models/Class');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const User = require('../models/User');

// ================= SUBJECT ASSIGNMENT CONTROLLER =================

exports.getAssignments = async (req, res) => {
    try {
        console.log('API Request: getAssignments');
        console.log('DB Config:', sequelize.config.database, sequelize.config.host);

        // Debug: Check existing tables
        const [results] = await sequelize.query("SHOW TABLES LIKE 'subject_assignments'");
        console.log('Table check result:', results);

        const { class_id, section_id } = req.query;
        const where = { school_id: req.user.school_id };
        if (class_id) where.class_id = class_id;
        if (section_id) where.section_id = section_id;

        await SubjectAssignment.sync();

        const assignments = await SubjectAssignment.findAll({
            where,
            include: [
                { model: Class, attributes: ['name'] },
                { model: Section, attributes: ['name'] },
                { model: Subject, attributes: ['name', 'code', 'type'] },
                { model: User, as: 'teacher', attributes: ['name'] }
            ]
        });
        res.json(assignments);
    } catch (error) {
        console.error('Get assignments error:', error);
        res.status(500).json({ message: 'Failed to fetch assignments' });
    }
};

exports.assignSubject = async (req, res) => {
    try {
        let { class_id, section_id, subject_id, teacher_id } = req.body;

        // Validation
        if (!class_id || !section_id || !subject_id) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        // Parse IDs
        class_id = parseInt(class_id);
        section_id = parseInt(section_id);
        subject_id = parseInt(subject_id);
        teacher_id = teacher_id ? parseInt(teacher_id) : null;

        // Establish School ID
        let schoolId = req.user.school_id;

        // If owner/super_admin, they might not have school_id in token, derive from class
        if (!schoolId && (req.user.role === 'owner' || req.user.role === 'super_admin')) {
            const classObj = await Class.findByPk(class_id);
            if (classObj) schoolId = classObj.school_id;
        }

        if (!schoolId) {
            return res.status(400).json({ message: 'School ID could not be determined. Please re-login or check permission.' });
        }

        // Debug: Check DB Name
        // const [dbResult] = await sequelize.query('SELECT DATABASE() as dbName');
        // console.log('Current Connected DB:', dbResult);

        // Emergency Sync
        await SubjectAssignment.sync();

        // check existing
        const existing = await SubjectAssignment.findOne({
            where: {
                class_id,
                section_id,
                subject_id,
                school_id: schoolId
            }
        });

        if (existing) {
            await existing.update({ teacher_id });
            res.json({ message: 'Assignment updated', assignment: existing });
        } else {
            const assignment = await SubjectAssignment.create({
                class_id,
                section_id,
                subject_id,
                teacher_id,
                school_id: schoolId
            });
            res.status(201).json({ message: 'Assignment created', assignment });
        }

    } catch (error) {
        console.error('Assign subject error:', error);
        res.status(500).json({ message: error.message || 'Failed to assign subject' });
    }
};

exports.deleteAssignment = async (req, res) => {
    try {
        const { id } = req.params;
        await SubjectAssignment.destroy({ where: { id, school_id: req.user.school_id } });
        res.json({ message: 'Assignment deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Failed to delete assignment' });
    }
};

exports.updateAssignment = async (req, res) => {
    try {
        const { id } = req.params;
        let { subject_id, teacher_id } = req.body;
        
        const assignment = await SubjectAssignment.findOne({ where: { id, school_id: req.user.school_id } });
        if (!assignment) {
            return res.status(404).json({ message: 'Assignment not found' });
        }
        
        await assignment.update({
            subject_id: parseInt(subject_id),
            teacher_id: teacher_id ? parseInt(teacher_id) : null
        });
        
        res.json({ message: 'Assignment updated', assignment });
    } catch (error) {
        console.error('Update assignment error:', error);
        res.status(500).json({ message: 'Failed to update assignment' });
    }
};

// ================= TIMETABLE CONTROLLER =================

exports.getTimetable = async (req, res) => {
    try {
        await Timetable.sync();
        const { class_id, section_id, teacher_id } = req.query;
        const where = { school_id: req.user.school_id };
        if (class_id) where.class_id = class_id;
        if (section_id) where.section_id = section_id;
        if (teacher_id) where.teacher_id = teacher_id;

        const timetable = await Timetable.findAll({
            where,
            include: [
                { model: Class, attributes: ['name'] },
                { model: Section, attributes: ['name'] },
                { model: Subject, attributes: ['name', 'code'] },
                { model: User, as: 'teacher', attributes: ['name'] }
            ],
            order: [['start_time', 'ASC']]
        });

        // Custom sort for Days
        const dayOrder = { 'Monday': 1, 'Tuesday': 2, 'Wednesday': 3, 'Thursday': 4, 'Friday': 5, 'Saturday': 6, 'Sunday': 7 };
        timetable.sort((a, b) => {
            const dayDiff = (dayOrder[a.day_of_week] || 8) - (dayOrder[b.day_of_week] || 8);
            if (dayDiff !== 0) return dayDiff;
            return a.start_time.localeCompare(b.start_time);
        });

        res.json(timetable);
    } catch (error) {
        console.error('Get timetable error:', error);
        res.status(500).json({ message: 'Failed to fetch timetable' });
    }
};

exports.saveTimetableEntry = async (req, res) => {
    try {
        await Timetable.sync();
        let { class_id, section_id, subject_id, teacher_id, day_of_week, start_time, end_time } = req.body;

        if (!class_id || !section_id || !subject_id || !day_of_week || !start_time || !end_time) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        class_id = parseInt(class_id);
        section_id = parseInt(section_id);
        subject_id = parseInt(subject_id);
        teacher_id = teacher_id ? parseInt(teacher_id) : null;

        // Establish School ID
        let schoolId = req.user.school_id;

        // If owner/super_admin, they might not have school_id in token, derive from class
        if (!schoolId && (req.user.role === 'owner' || req.user.role === 'super_admin')) {
            const classObj = await Class.findByPk(class_id);
            if (classObj) schoolId = classObj.school_id;
        }

        if (!schoolId) {
            return res.status(400).json({ message: 'School ID could not be determined.' });
        }

        const { Op } = require('sequelize');

        // Check for duplicate / overlapping slots for this class & section on the same day
        const duplicate = await Timetable.findOne({
            where: {
                school_id: schoolId,
                class_id,
                section_id,
                day_of_week,
                [Op.or]: [
                    {
                        start_time: {
                            [Op.lt]: end_time
                        },
                        end_time: {
                            [Op.gt]: start_time
                        }
                    }
                ]
            }
        });

        if (duplicate) {
            return res.status(400).json({ 
                message: `A timetable entry already exists or overlaps for this class and section on ${day_of_week} between ${duplicate.start_time} and ${duplicate.end_time}.`
            });
        }

        const entry = await Timetable.create({
            class_id,
            section_id,
            subject_id,
            teacher_id,
            day_of_week,
            start_time,
            end_time,
            school_id: schoolId
        });

        res.status(201).json({ message: 'Timetable entry saved', entry });
    } catch (error) {
        console.error('Save timetable error:', error);
        res.status(500).json({ message: error.message || 'Failed to save timetable entry' });
    }
};

exports.deleteTimetableEntry = async (req, res) => {
    try {
        const { id } = req.params;
        await Timetable.destroy({ where: { id, school_id: req.user.school_id } });
        res.json({ message: 'Entry deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Failed to delete entry' });
    }
};

exports.updateTimetableEntry = async (req, res) => {
    try {
        const { id } = req.params;
        let { subject_id, teacher_id, day_of_week, start_time, end_time } = req.body;
        
        const entry = await Timetable.findOne({ where: { id, school_id: req.user.school_id } });
        if (!entry) {
            return res.status(404).json({ message: 'Timetable entry not found' });
        }

        const { Op } = require('sequelize');

        // Check for duplicate / overlapping slots (excluding this slot itself)
        const duplicate = await Timetable.findOne({
            where: {
                id: { [Op.ne]: id },
                school_id: entry.school_id,
                class_id: entry.class_id,
                section_id: entry.section_id,
                day_of_week,
                [Op.or]: [
                    {
                        start_time: {
                            [Op.lt]: end_time
                        },
                        end_time: {
                            [Op.gt]: start_time
                        }
                    }
                ]
            }
        });

        if (duplicate) {
            return res.status(400).json({ 
                message: `A timetable entry already exists or overlaps for this class and section on ${day_of_week} between ${duplicate.start_time} and ${duplicate.end_time}.`
            });
        }
        
        await entry.update({
            subject_id: parseInt(subject_id),
            teacher_id: teacher_id ? parseInt(teacher_id) : null,
            day_of_week,
            start_time,
            end_time
        });
        
        res.json({ message: 'Timetable entry updated', entry });
    } catch (error) {
        console.error('Update timetable error:', error);
        res.status(500).json({ message: 'Failed to update timetable entry' });
    }
};

exports.syncDB = async (req, res) => {
    try {
        await SubjectAssignment.sync({ alter: true });
        await Timetable.sync({ alter: true });
        res.json({ message: 'Tables synced' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: error.message });
    }
};
