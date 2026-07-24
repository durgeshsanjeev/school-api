const User = require('../models/User');
const Role = require('../models/Role');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');

exports.createStaff = async (req, res) => {
    try {
        const { name, username, password, email, phone, permissions, role_id } = req.body;
        const school_id = req.user.school_id; // Assume set by auth middleware

        if (!school_id) {
            return res.status(400).json({ message: 'School ID missing from user context' });
        }

        const School = require('../models/School');
        const schoolInfo = await School.findByPk(school_id);
        if (schoolInfo && schoolInfo.staff_limit) {
            const currentStaffCount = await User.count({
                where: {
                    school_id: school_id,
                    role: { [Op.in]: ['staff', 'teacher', 'admin', 'driver', 'school_admin'] } // Common staff roles
                }
            });
            if (currentStaffCount >= schoolInfo.staff_limit) {
                return res.status(400).json({ message: `Staff limit (${schoolInfo.staff_limit}) reached for this school.` });
            }
        }

        // Check if username exists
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

        let staffPermissions = permissions || {};
        if (role_id) {
            const role = await Role.findOne({ where: { id: role_id, school_id } });
            if (role && role.permissions) {
                staffPermissions = role.permissions;
            }
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newStaff = await User.create({
            name,
            username,
            password: hashedPassword,
            email,
            phone,
            permissions: staffPermissions,
            role: 'staff',  // Explicitly set role to 'staff'
            school_id,
            school_id,
            role_id: role_id || null,
            gender: req.body.gender,
            dob: req.body.dob,
            address: req.body.address,
            joining_date: req.body.joining_date,
            qualification: req.body.qualification,
            designation: req.body.designation
        });



        res.status(201).json({ message: 'Staff created successfully', staff: newStaff });
    } catch (error) {
        console.error('Create staff error:', error);
        res.status(500).json({ message: 'Failed to create staff', error: error.message });
    }
};

exports.getAllStaff = async (req, res) => {
    try {
        const { school_id, role } = req.user;
        let whereClause = {};
        
        if (req.query.role) {
            const requestedRoles = req.query.role.split(',');
            whereClause.role = { [Op.in]: requestedRoles };
        } else {
            whereClause[Op.or] = [
                { role: { [Op.in]: ['staff', 'teacher', 'driver'] } },
                { role_id: { [Op.ne]: null } }
            ];
        }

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
                }
            ]
        };

        if (req.query.deleted === 'true') {
            whereClause.deletedAt = { [Op.ne]: null };
            queryOptions.paranoid = false;
        }

        const staff = await User.findAll(queryOptions);


        res.json(staff);
    } catch (error) {
        console.error('Get staff error:', error);

        res.status(500).json({ message: 'Failed to fetch staff' });
    }
};

exports.getStaffById = async (req, res) => {
    try {
        console.log('DEBUG: getStaffById called with ID:', req.params.id);
        const { id } = req.params;
        const { school_id, role } = req.user;
        console.log('DEBUG: User ctx:', { school_id, role });

        let whereClause = {
            id,
            [Op.or]: [
                { role: { [Op.in]: ['staff', 'teacher', 'driver'] } },
                { role_id: { [Op.ne]: null } }
            ]
        };
        if (role !== 'owner' && role !== 'super_admin') {
            whereClause.school_id = school_id;
        }
        console.log('DEBUG: Where clause:', whereClause);

        const staff = await User.findOne({
            where: whereClause,
            attributes: { exclude: ['password'] },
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
                }
            ]
        });

        if (!staff) {
            console.log('DEBUG: Staff not found');
            return res.status(404).json({ message: 'Staff not found or access denied' });
        }
        res.json(staff);
    } catch (error) {
        console.error('Get staff error:', error);
        res.status(500).json({ message: 'Failed to fetch staff details' });
    }
};

exports.updateStaff = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email, phone, permissions, password, role_id, school_id: new_school_id } = req.body;
        const { school_id, role } = req.user;

        let whereClause = {
            id,
            [Op.or]: [
                { role: { [Op.in]: ['staff', 'teacher', 'driver'] } },
                { role_id: { [Op.ne]: null } }
            ]
        };
        if (role !== 'owner' && role !== 'super_admin') {
            whereClause.school_id = school_id;
        }

        const staff = await User.findOne({ 
            where: whereClause,
            paranoid: false 
        });

        if (!staff) {
            return res.status(404).json({ message: 'Staff not found' });
        }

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

        staff.name = name || staff.name;
        staff.email = email || staff.email;
        staff.phone = phone || staff.phone;
        staff.gender = req.body.gender || staff.gender;
        staff.dob = req.body.dob || staff.dob;
        staff.address = req.body.address || staff.address;
        staff.joining_date = req.body.joining_date || staff.joining_date;
        staff.qualification = req.body.qualification || staff.qualification;
        staff.designation = req.body.designation || staff.designation;

        if ((role === 'owner' || role === 'super_admin') && new_school_id) {
            staff.school_id = new_school_id;
        }

        // Restore functionality
        if (req.body.restore === true) {
            await staff.restore();
        }

        if (role_id) {
            staff.role_id = role_id;
            // Use staff's school_id (or 1 for global) for role lookup
            const roleObj = await Role.findOne({
                where: {
                    id: role_id,
                    [Op.or]: [
                        { school_id: staff.school_id },
                        { school_id: 1 }
                    ]
                }
            });
            if (roleObj && roleObj.permissions) {
                staff.permissions = roleObj.permissions;
            }
        } else if (permissions) {
            staff.permissions = permissions;
        }

        if (password && password.trim() !== '') {
            staff.password = await bcrypt.hash(password, 10);
        }

        await staff.save();

        res.json({ message: 'Staff updated successfully', staff });
    } catch (error) {
        console.error('Update staff error:', error);
        res.status(500).json({ message: 'Failed to update staff' });
    }
};

exports.deleteStaff = async (req, res) => {
    try {
        const { id } = req.params;
        const { school_id, role } = req.user;

        let whereClause = {
            id,
            [Op.or]: [
                { role: { [Op.in]: ['staff', 'teacher', 'driver'] } },
                { role_id: { [Op.ne]: null } }
            ]
        };
        if (role !== 'owner' && role !== 'super_admin') {
            whereClause.school_id = school_id;
        }

        const staff = await User.findOne({ 
            where: whereClause,
            paranoid: false
        });

        if (!staff) {
            return res.status(404).json({ message: 'Staff not found' });
        }

        const force = req.query.force === 'true';
        await staff.destroy({ force });
        res.json({ message: force ? 'Staff permanently deleted' : 'Staff deleted successfully' });
    } catch (error) {
        console.error('Delete staff error:', error);
        res.status(500).json({ message: 'Failed to delete staff' });
    }
};
