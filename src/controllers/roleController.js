const Role = require('../models/Role');
const { Sequelize } = require('sequelize');

exports.createRole = async (req, res) => {
    try {
        console.log('DEBUG: createRole called');
        console.log('DEBUG: User:', req.user);
        console.log('DEBUG: Body:', req.body);

        const { name, permissions } = req.body;
        const school_id = req.user.school_id;

        if (!school_id) {
            console.error('DEBUG: school_id is missing from req.user');
            return res.status(400).json({ message: 'School ID is missing from user session' });
        }

        if (!name) {
            return res.status(400).json({ message: 'Role name is required' });
        }

        const existingRole = await Role.findOne({ where: { name, school_id } });
        if (existingRole) {
            return res.status(400).json({ message: 'Role already exists' });
        }

        const role = await Role.create({
            name,
            permissions,
            school_id
        });

        res.status(201).json({ message: 'Role created successfully', role });
    } catch (error) {
        console.error('Create role error:', error);
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};


exports.getAllRoles = async (req, res) => {
    try {
        const { role } = req.user;
        let school_id = req.user.school_id;

        // Optionally override school_id with query parameter for owners/admins
        if (req.query.school_id && req.query.school_id !== 'null' && req.query.school_id !== 'undefined') {
            school_id = req.query.school_id;
        }

        let whereClause = {};

        // If not owner/super_admin, strictly filter by their school_id
        if (role !== 'owner' && role !== 'super_admin') {
            whereClause.school_id = req.user.school_id;
        } else if (school_id && school_id !== 'null' && school_id !== 'undefined') {
            whereClause.school_id = school_id;
        }

        // Check if we need to auto-create missing default roles (e.g. Driver)
        // This is a self-healing check. Only execute if a valid school_id is provided.
        if (school_id && school_id !== 'null' && school_id !== 'undefined') {
            const defaultRoles = ['Teacher', 'Staff', 'Accountant', 'Driver'];
            const existingRoles = await Role.findAll({
                where: { school_id },
                attributes: ['name']
            });
            const existingRoleNames = existingRoles.map(r => r.name);

            const missingRoles = defaultRoles.filter(r => !existingRoleNames.includes(r));

            if (missingRoles.length > 0) {
                console.log(`Auto-creating missing roles for school ${school_id}:`, missingRoles);
                for (const roleName of missingRoles) {
                    let permissions = {};
                    if (roleName === 'Driver') {
                        permissions = { tasks: { read: true, view: true }, transport: { read: true, view: true } };
                    } else if (roleName === 'Teacher') {
                        permissions = { students: { read: true, view: true, create: true }, exams: { read: true, view: true, create: true } };
                    } else if (roleName === 'Staff') {
                        permissions = { students: { read: true, view: true } };
                    } else if (roleName === 'Accountant') {
                        permissions = { fees: { read: true, view: true, create: true }, payroll: { read: true, view: true } };
                    }

                    await Role.create({
                        name: roleName,
                        school_id: school_id,
                        status: 'active',
                        permissions
                    });
                }
            }
        }

        // Optional: Allow filtering by school_id via query param for efficiency if needed
        // but for now, if owner, we return all (or let frontend filter)

        const roles = await Role.findAll({
            where: whereClause,
            attributes: {
                include: [
                    [
                        Sequelize.literal(`(
                            SELECT COUNT(*)
                            FROM users AS u
                            WHERE
                                u.role_id = Role.id
                        )`),
                        'user_count'
                    ]
                ]
            }
        });
        res.json(roles);
    } catch (error) {
        console.error('Get roles error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getRole = async (req, res) => {
    try {
        const { id } = req.params;
        const school_id = req.user.school_id;
        const role = await Role.findOne({ where: { id, school_id } });

        if (!role) {
            return res.status(404).json({ message: 'Role not found' });
        }
        res.json(role);
    } catch (error) {
        console.error('Get role error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.updateRole = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, permissions } = req.body;
        const school_id = req.user.school_id;

        const role = await Role.findOne({ where: { id, school_id } });
        if (!role) {
            return res.status(404).json({ message: 'Role not found' });
        }

        role.name = name || role.name;
        role.permissions = permissions || role.permissions;
        await role.save();

        res.json({ message: 'Role updated successfully', role });
    } catch (error) {
        console.error('Update role error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.deleteRole = async (req, res) => {
    try {
        const { id } = req.params;
        const school_id = req.user.school_id;

        const role = await Role.findOne({ where: { id, school_id } });
        if (!role) {
            return res.status(404).json({ message: 'Role not found' });
        }

        await role.destroy();
        res.json({ message: 'Role deleted successfully' });
    } catch (error) {
        console.error('Delete role error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};
