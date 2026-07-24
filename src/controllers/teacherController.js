const User = require('../models/User');
const Role = require('../models/Role');
const Class = require('../models/Class');
const Section = require('../models/Section');
const bcrypt = require('bcryptjs');

exports.createTeacher = async (req, res) => {
    try {
        const { name, username, password, email, phone, role_id, class_id, section_id, gender, dob, address, joining_date, qualification, designation } = req.body;
        const school_id = req.user.school_id;

        if (!school_id) {
            return res.status(400).json({ message: 'School ID missing from user context' });
        }

        const School = require('../models/School');
        const schoolInfo = await School.findByPk(school_id);
        if (schoolInfo && schoolInfo.staff_limit) {
            const { Op } = require('sequelize');
            const currentStaffCount = await User.count({
                where: {
                    school_id: school_id,
                    role: { [Op.in]: ['staff', 'teacher', 'admin', 'driver', 'school_admin'] }
                }
            });
            if (currentStaffCount >= schoolInfo.staff_limit) {
                return res.status(400).json({ message: `Staff limit (${schoolInfo.staff_limit}) reached for this school.` });
            }
        }

        const existingUser = await User.findOne({ where: { username } });
        if (existingUser) {
            return res.status(400).json({ message: 'Username already exists' });
        }

        if (email) {
            const existingEmail = await User.findOne({ where: { email } });
            if (existingEmail) {
                return res.status(400).json({ message: 'Email already exists' });
            }
        }

        if (phone) {
            const existingPhone = await User.findOne({ where: { phone } });
            if (existingPhone) {
                return res.status(400).json({ message: 'Phone number already exists' });
            }
        }

        let teacherPermissions = {};
        if (role_id) {
            const role = await Role.findOne({ where: { id: role_id, school_id } });
            if (role && role.permissions) {
                teacherPermissions = role.permissions;
            }
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newTeacher = await User.create({
            name,
            username,
            password: hashedPassword,
            email,
            phone,
            permissions: teacherPermissions,
            role: 'teacher',
            school_id,
            role_id: role_id || null,
            gender: gender || null,
            dob: dob || null,
            address: address || null,
            joining_date: joining_date || null,
            qualification: qualification || null,
            designation: designation || null
        });

        if (class_id || section_id) {
            // Assign as Class Teacher
            if (class_id && !section_id) {
                await Class.update({ class_teacher_id: newTeacher.id }, { where: { id: class_id } });
            }
            // Assign as Section Teacher
            if (section_id) {
                await Section.update({ class_teacher_id: newTeacher.id }, { where: { id: section_id } });
            }
        }

        res.status(201).json({ message: 'Teacher created successfully', teacher: newTeacher });
    } catch (error) {
        console.error('Create teacher error:', error);
        res.status(500).json({ message: 'Failed to create teacher', error: error.message });
    }
};

exports.getAllTeachers = async (req, res) => {
    try {
        const { school_id, role } = req.user;
        let whereClause = { role: 'teacher' };

        if (role === 'school_admin' || (role !== 'super_admin' && role !== 'owner')) {
            whereClause.school_id = school_id;
        }

        const queryOptions = {
            where: whereClause,
            attributes: { exclude: ['password'], include: ['deletedAt'] },
            include: [
                {
                    model: Role,
                    as: 'userRole',
                    attributes: ['name']
                },
                {
                    model: require('../models/School'),
                    as: 'school',
                    attributes: ['name']
                },
                {
                    model: Class,
                    as: 'assignedClass',
                    attributes: ['id', 'name']
                },
                {
                    model: Section,
                    as: 'assignedSection',
                    attributes: ['id', 'name', 'class_id'],
                    include: [{
                        model: Class,
                        attributes: ['name']
                    }]
                }
            ]
        };

        if (req.query.deleted === 'true') {
            const { Op } = require('sequelize');
            whereClause.deletedAt = { [Op.ne]: null };
            queryOptions.paranoid = false;
        }

        const teachers = await User.findAll(queryOptions);
        res.json(teachers);
    } catch (error) {
        console.error('Get teachers error:', error);
        res.status(500).json({ message: 'Failed to fetch teachers' });
    }
};

exports.getTeacherById = async (req, res) => {
    try {
        const { id } = req.params;
        const { school_id, role } = req.user;

        // Build where clause based on role
        const whereClause = { id, role: 'teacher' };
        if (role !== 'owner' && role !== 'super_admin') {
            whereClause.school_id = school_id;
        }

        const teacher = await User.findOne({
            where: whereClause,
            attributes: { exclude: ['password'] },
            include: [
                {
                    model: Role,
                    as: 'userRole',
                    attributes: ['name']
                },
                {
                    model: Class,
                    as: 'assignedClass',
                    attributes: ['id', 'name']
                },
                {
                    model: Section,
                    as: 'assignedSection',
                    attributes: ['id', 'name', 'class_id']
                }
            ]
        });

        if (!teacher) {
            return res.status(404).json({ message: 'Teacher not found' });
        }
        res.json(teacher);
    } catch (error) {
        console.error('Get teacher error:', error);
        res.status(500).json({ message: 'Failed to fetch teacher' });
    }
};

exports.updateTeacher = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email, phone, permissions, password, role_id, class_id, section_id, school_id: new_school_id } = req.body;
        const { school_id, role } = req.user;

        // Build where clause based on role
        const whereClause = { id, role: 'teacher' };
        if (role !== 'owner' && role !== 'super_admin') {
            whereClause.school_id = school_id;
        }

        const teacher = await User.findOne({ 
            where: whereClause,
            paranoid: false 
        });

        if (!teacher) {
            return res.status(404).json({ message: 'Teacher not found' });
        }

        const { Op } = require('sequelize');

        // Check if email exists for another user
        if (email) {
            const existingEmail = await User.findOne({
                where: {
                    email,
                    id: { [Op.ne]: id }
                }
            });
            if (existingEmail) {
                return res.status(400).json({ message: 'Email already exists' });
            }
        }

        // Check if phone exists for another user
        if (phone) {
            const existingPhone = await User.findOne({
                where: {
                    phone,
                    id: { [Op.ne]: id }
                }
            });
            if (existingPhone) {
                return res.status(400).json({ message: 'Phone number already exists' });
            }
        }

        teacher.name = name || teacher.name;
        teacher.email = email || teacher.email;
        teacher.phone = phone || teacher.phone;
        teacher.gender = req.body.gender || teacher.gender;
        teacher.dob = req.body.dob || teacher.dob;
        teacher.address = req.body.address || teacher.address;
        teacher.joining_date = req.body.joining_date || teacher.joining_date;
        teacher.qualification = req.body.qualification || teacher.qualification;
        teacher.designation = req.body.designation || teacher.designation;

        // Allow updating school_id if owner/super_admin
        if ((role === 'owner' || role === 'super_admin') && new_school_id) {
            teacher.school_id = new_school_id;
        }

        // Restore functionality
        if (req.body.restore === true) {
            await teacher.restore();
        }

        // For role update:
        // Use the teacher's (potentially new) school_id for role lookup
        if (role_id) {
            teacher.role_id = role_id;
            // Validate role against teacher's school
            const roleObj = await Role.findOne({
                where: {
                    id: role_id,
                    [Op.or]: [
                        { school_id: teacher.school_id },
                        { school_id: 1 } // Assuming 1 is default/global school if applicable, or remove this line
                    ]
                }
            });

            if (roleObj && roleObj.permissions) {
                teacher.permissions = roleObj.permissions;
            }
        }

        if (password && password.trim() !== '') {
            teacher.password = await bcrypt.hash(password, 10);
        }

        await teacher.save();

        // Handle Class/Section Teacher Assignment
        if (class_id !== undefined || section_id !== undefined) {
            // 1. Clear previous assignments
            await Class.update({ class_teacher_id: null }, { where: { class_teacher_id: id } });
            await Section.update({ class_teacher_id: null }, { where: { class_teacher_id: id } });

            // 2. Assign
            if (section_id) {
                // Assigned to specific section
                await Section.update({ class_teacher_id: id }, { where: { id: section_id } });
            } else if (class_id) {
                // Assigned to entire class
                await Class.update({ class_teacher_id: id }, { where: { id: class_id } });
            }
        }

        res.json({ message: 'Teacher updated successfully', teacher });
    } catch (error) {
        console.error('Update teacher error:', error);
        res.status(500).json({ message: 'Failed to update teacher', error: error.message });
    }
};

exports.deleteTeacher = async (req, res) => {
    try {
        const { id } = req.params;
        const { school_id, role } = req.user;

        // Build where clause based on role
        const whereClause = { id, role: 'teacher' };
        if (role !== 'owner' && role !== 'super_admin') {
            whereClause.school_id = school_id;
        }

        const teacher = await User.findOne({ 
            where: whereClause,
            paranoid: false
        });

        if (!teacher) {
            return res.status(404).json({ message: 'Teacher not found' });
        }

        const force = req.query.force === 'true';
        await teacher.destroy({ force });
        res.json({ message: force ? 'Teacher permanently deleted' : 'Teacher deleted successfully' });
    } catch (error) {
        console.error('Delete teacher error:', error);
        res.status(500).json({ message: 'Failed to delete teacher' });
    }
};

