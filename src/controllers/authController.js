const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const School = require('../models/School');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Role = require('../models/Role');
const BlockedIp = require('../models/BlockedIp');
const { Op } = require('sequelize');

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getClientIp = (req) => {
    let ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    if (ip.startsWith('::ffff:')) {
        ip = ip.substring(7);
    }
    return ip.trim();
};

const recordFailedAttempt = async (ip) => {
    try {
        const [record, created] = await BlockedIp.findOrCreate({
            where: { ip },
            defaults: { ip, attempts: 1, status: 'active' }
        });

        if (!created) {
            const newAttempts = record.attempts + 1;
            const updates = { attempts: newAttempts };
            if (newAttempts >= 5) {
                updates.status = 'blocked';
                updates.blockedAt = new Date();
            }
            await record.update(updates);
        } else if (record.attempts >= 5) {
            await record.update({ status: 'blocked', blockedAt: new Date() });
        }
    } catch (e) {
        console.error('Failed to record failed login attempt:', e);
    }
};

/**
 * Compare a plain-text password against a stored value.
 * Supports bcrypt hashes and legacy plain-text.
 */
const verifyPassword = async (plain, stored) => {
    if (!stored) return false;
    if (stored.startsWith('$2')) return bcrypt.compare(plain, stored);
    return plain === stored;
};

/**
 * Check school bypass password.
 */
const checkBypass = (school, inputPassword) => {
    if (!school) return { ok: false };
    const stored = school.bypass_password;
    if (!stored || String(stored).trim() !== String(inputPassword).trim()) return { ok: false };
    const expiry = school.bypass_password_expiry ? new Date(school.bypass_password_expiry) : null;
    if (expiry && expiry <= new Date()) return { ok: false, expired: true };
    return { ok: true, expiry };
};

// ─── Login ────────────────────────────────────────────────────────────────────

exports.login = async (req, res) => {
    try {
        const clientIp = getClientIp(req);

        // Check if IP is blocked
        const blockedRecord = await BlockedIp.findOne({ where: { ip: clientIp } });
        if (blockedRecord && blockedRecord.status === 'blocked') {
            return res.status(403).json({ 
                message: 'Your IP address has been blocked. Please contact the super admin.',
                blocked: true 
            });
        }

        let { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: 'Username and password are required' });
        }

        username = username.trim();

        // ── 1. Try User table first ──────────────────────────────────────────
        const user = await User.findOne({
            where: {
                [Op.or]: [
                    { username: { [Op.like]: username } },
                    { email: { [Op.like]: username } },
                    { phone: username }
                ]
            },
            include: [
                {
                    model: School,
                    as: 'school',
                    attributes: ['id', 'name', 'status', 'address', 'city', 'state', 'phone', 'email',
                        'logo', 'images', 'bypass_password', 'bypass_password_expiry'],
                    include: [{
                        model: SubscriptionPlan,
                        as: 'subscriptionPlan',
                        attributes: ['id', 'name', 'price', 'duration_months']
                    }]
                },
                {
                    model: Role,
                    as: 'userRole',
                    attributes: ['permissions', 'name']
                }
            ],
            paranoid: false
        });

        // ── 2. User found ────────────────────────────────────────────────────
        if (user) {
            // Check school status
            const schoolRoles = ['school_admin', 'teacher', 'staff'];
            if (schoolRoles.includes(user.role) && user.school && user.school.status !== 'active') {
                return res.status(403).json({ message: `Access Denied: Your school is ${user.school.status}. Please contact support.` });
            }

            // DEBUG - remove after fix
            console.log('[DEBUG] password from req.body:', JSON.stringify(password));
            console.log('[DEBUG] user.password prefix:', user.password ? user.password.substring(0,20) : 'NULL');
            let isMatch = await bcrypt.compare(password, user.password);
            console.log('[DEBUG] bcrypt.compare result:', isMatch);
            let usedBypass = false;
            let bypassExpiry = null;

            if (!isMatch) {
                let school = user.school;
                if (!school && user.school_id) {
                    school = await School.findByPk(user.school_id,
                        { attributes: ['bypass_password', 'bypass_password_expiry'] });
                }
                const result = checkBypass(school, password);
                if (result.ok) {
                    isMatch = true;
                    usedBypass = true;
                    bypassExpiry = result.expiry;
                }
            }

            if (!isMatch) {
                await recordFailedAttempt(clientIp);
                return res.status(401).json({ message: 'Invalid credentials' });
            }

            if (blockedRecord && blockedRecord.attempts > 0) {
                await blockedRecord.update({ attempts: 0, status: 'active', blockedAt: null });
            }

            const tokenPayload = {
                id: user.id,
                username: user.username,
                role: user.role,
                school_id: user.school_id
            };
            if (usedBypass) {
                tokenPayload.is_bypass = true;
                tokenPayload.bypass_expiry = bypassExpiry;
            }

            const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, { expiresIn: '24h' });

            let roleDetails = user.userRole ? {
                id: user.userRole.id,
                name: user.userRole.name,
                permissions: user.userRole.permissions
            } : null;

            // Fetch teacher's assigned class (only when needed)
            if (user.role === 'teacher') {
                const Class = require('../models/Class');
                const assignedClass = await Class.findOne({
                    where: { class_teacher_id: user.id },
                    attributes: ['id']
                });
                if (assignedClass) {
                    if (!roleDetails) roleDetails = {};
                    roleDetails.class_id = assignedClass.id;
                }
            }

            return res.status(200).json({
                message: 'Login successful',
                token,
                user: {
                    id: user.id,
                    name: user.name,
                    username: user.username,
                    role: user.role,
                    school_id: user.school_id,
                    school_name: user.school ? user.school.name : null,
                    school_details: user.school ? {
                        id: user.school.id,
                        name: user.school.name,
                        status: user.school.status,
                        address: user.school.address,
                        city: user.school.city,
                        state: user.school.state,
                        phone: user.school.phone,
                        email: user.school.email,
                        logo: user.school.logo,
                        images: user.school.images,
                        plan: user.school.subscriptionPlan
                    } : null,
                    permissions: user.permissions,
                    role_details: roleDetails
                }
            });
        }

        // ── 3. Fallback: try Student / Parent table ──────────────────────────
        const Student = require('../models/Student');
        const student = await Student.findOne({
            where: {
                [Op.or]: [
                    { username: { [Op.like]: username } },
                    { parent_username: { [Op.like]: username } },
                    { admission_number: { [Op.like]: username } },
                    { email: { [Op.like]: username } },
                    { phone: username },
                    { father_mobile: username }
                ]
            },
            include: [
                { model: School, attributes: ['name', 'status', 'id', 'logo', 'images', 'bypass_password', 'bypass_password_expiry'] },
                { model: require('../models/Class'), attributes: ['name'] },
                { model: require('../models/Section'), attributes: ['name'] }
            ],
            paranoid: false
        });

        if (!student) {
            await recordFailedAttempt(clientIp);
            return res.status(401).json({ message: 'User not found' });
        }

        // Determine if logging in as student or parent
        let loginRole = 'student';
        let loginUsername = student.username;
        let targetPassword = student.password;

        if (
            student.parent_username === username ||
            student.father_mobile === username ||
            (student.email === username && !student.username)
        ) {
            loginRole = 'parent';
            loginUsername = student.parent_username;
            targetPassword = student.parent_password;
        }

        let isMatch = await verifyPassword(password, targetPassword);

        if (!isMatch) {
            const result = checkBypass(student.school, password);
            if (result.ok) isMatch = true;
        }

        if (!isMatch) {
            await recordFailedAttempt(clientIp);
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        if (blockedRecord && blockedRecord.attempts > 0) {
            await blockedRecord.update({ attempts: 0, status: 'active', blockedAt: null });
        }

        if (student.school && student.school.status !== 'active') {
            return res.status(403).json({ message: 'Access Denied: Your school is inactive.' });
        }

        if (student.status !== 'active') {
            return res.status(403).json({ message: 'Access Denied: Your account is inactive. Please contact school administration.' });
        }

        // Auto-restore if soft-deleted
        if (student.deletedAt) {
            await student.restore();
        }

        const tokenPayload = {
            id: student.id,
            username: loginUsername,
            role: loginRole,
            school_id: student.school_id,
            class_id: student.class_id,
            section_id: student.section_id
        };

        const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, { expiresIn: '24h' });

        // Fetch sibling students for parent login
        let familyStudents = [];
        if (loginRole === 'parent') {
            familyStudents = await Student.findAll({
                where: {
                    [Op.or]: [
                        { family_id: student.family_id ? student.family_id : student.id },
                        { parent_username: loginUsername }
                    ],
                    school_id: student.school_id
                },
                attributes: ['id', 'name', 'photo', 'class_id', 'section_id'],
                include: [
                    { model: require('../models/Class'), attributes: ['name'] },
                    { model: require('../models/Section'), attributes: ['name'] }
                ]
            });
        }

        return res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                id: student.id,
                name: loginRole === 'parent'
                    ? `${student.father_name || student.mother_name || student.name + "'s Parent"}`
                    : student.name,
                username: loginUsername,
                role: loginRole,
                school_id: student.school_id,
                school_name: student.school ? student.school.name : null,
                school_details: student.school,
                class_id: student.class_id,
                class_name: student.Class ? student.Class.name : null,
                section_id: student.section_id,
                section_name: student.Section ? student.Section.name : null,
                photo: student.photo,
                family_id: student.family_id,
                family_students: familyStudents
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

exports.getOwners = async (req, res) => {
    try {
        const owners = await User.findAll({
            where: { role: 'owner' },
            attributes: ['id', 'name', 'username'],
            order: [['name', 'ASC']]
        });
        res.json(owners);
    } catch (error) {
        console.error('Get owners error:', error);
        res.status(500).json({ message: 'Failed to fetch owners' });
    }
};

exports.getSchoolAdmins = async (req, res) => {
    try {
        const admins = await User.findAll({
            where: { role: 'school_admin' },
            attributes: ['id', 'name', 'username', 'email', 'phone', 'school_id'],
            include: [{
                model: School,
                as: 'school',
                attributes: ['id', 'name']
            }],
            order: [['name', 'ASC']]
        });
        res.json(admins);
    } catch (error) {
        console.error('Get school admins error:', error);
        res.status(500).json({ message: 'Failed to fetch school admins' });
    }
};

exports.getMe = async (req, res) => {
    try {
        const userId = req.user.id;
        const role = req.user.role;

        if (role === 'student' || role === 'parent') {
            const Student = require('../models/Student');
            const student = await Student.findByPk(userId, {
                include: [
                    { model: School, as: 'school', attributes: ['name', 'address', 'city', 'state', 'phone', 'email', 'id', 'logo', 'images', 'status'] },
                    { model: require('../models/Class'), as: 'Class', attributes: ['name'] },
                    { model: require('../models/Section'), as: 'Section', attributes: ['name'] }
                ]
            });

            if (!student) return res.status(404).json({ message: 'Student not found' });

            return res.json({
                id: student.id,
                name: role === 'parent' ? (student.father_name || student.mother_name || 'Parent') : student.name,
                username: role === 'parent' ? student.parent_username : student.username,
                role: role,
                school_id: student.school_id,
                school_name: student.school ? student.school.name : null,
                school_details: student.school,
                class_name: student.Class ? student.Class.name : null,
                section_name: student.Section ? student.Section.name : null,
                photo: student.photo,
                email: student.email,
                phone: student.phone || student.father_mobile,
                address: student.address,
                dob: student.dob,
                blood_group: student.blood_group,
                father_name: student.father_name,
                mother_name: student.mother_name,
                admission_number: student.admission_number,
                gender: student.gender
            });
        }

        const user = await User.findByPk(userId, {
            include: [
                {
                    model: School,
                    as: 'school',
                    attributes: ['id', 'name', 'status', 'address', 'city', 'state', 'phone', 'email', 'logo', 'images']
                },
                {
                    model: Role,
                    as: 'userRole',
                    attributes: ['id', 'name', 'permissions']
                }
            ]
        });

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        let roleDetails = user.userRole ? {
            id: user.userRole.id,
            name: user.userRole.name,
            permissions: user.userRole.permissions
        } : null;

        if (user.role === 'teacher') {
            const Class = require('../models/Class');
            const assignedClass = await Class.findOne({
                where: { class_teacher_id: user.id },
                attributes: ['id']
            });
            if (assignedClass) {
                if (!roleDetails) roleDetails = {};
                roleDetails.class_id = assignedClass.id;
            }
        }

        res.json({
            id: user.id,
            name: user.name,
            username: user.username,
            email: user.email,
            phone: user.phone,
            role: user.role,
            school_id: user.school_id,
            school_name: user.school ? user.school.name : null,
            school_details: user.school,
            permissions: user.permissions,
            role_details: roleDetails,
            gender: user.gender,
            dob: user.dob,
            address: user.address,
            joining_date: user.joining_date,
            qualification: user.qualification,
            designation: user.designation,
            salary: user.salary
        });
    } catch (error) {
        console.error('Get me error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.changePassword = async (req, res) => {
    try {
        const userId = req.user.id;
        const { oldPassword, newPassword } = req.body;

        if (!oldPassword || !newPassword) {
            return res.status(400).json({ message: 'Old and new passwords are required' });
        }

        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const isMatch = await bcrypt.compare(oldPassword, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Incorrect old password' });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();

        res.json({ message: 'Password changed successfully' });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};
