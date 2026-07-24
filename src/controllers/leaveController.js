const LeaveRequest = require('../models/LeaveRequest');
const User = require('../models/User');
const Student = require('../models/Student');
const Class = require('../models/Class');
const Section = require('../models/Section');
const { Op } = require('sequelize');

// Apply for a leave
exports.applyLeave = async (req, res) => {
    try {
        const { leave_type, start_date, end_date, reason } = req.body;
        const school_id = req.user.school_id;

        if (!school_id) {
            return res.status(400).json({ message: 'School ID missing from user context' });
        }

        if (!leave_type || !start_date || !end_date || !reason) {
            return res.status(400).json({ message: 'All fields are required (leave_type, start_date, end_date, reason)' });
        }

        let student_id = null;
        let user_id = null;
        let role = req.user.role;

        if (role === 'student' || role === 'parent') {
            student_id = req.user.student_id || req.user.id;
            role = 'student';
        } else {
            user_id = req.user.id;
            // Map common roles if needed or keep staff/teacher
            if (role !== 'teacher' && role !== 'staff') {
                role = 'staff'; // fallback for driver, etc.
            }
        }

        const newLeave = await LeaveRequest.create({
            school_id,
            user_id,
            student_id,
            role,
            leave_type,
            start_date,
            end_date,
            reason,
            status: 'pending'
        });

        res.status(201).json({ message: 'Leave request submitted successfully', leave: newLeave });
    } catch (error) {
        console.error('Apply leave error:', error);
        res.status(500).json({ message: 'Failed to submit leave request', error: error.message });
    }
};

// Get leaves (list)
exports.getLeaves = async (req, res) => {
    try {
        const { school_id, role, id } = req.user;
        const { role: filterRole, status: filterStatus } = req.query;

        if (!school_id) {
            return res.status(400).json({ message: 'School ID missing from user context' });
        }

        let whereClause = { school_id };

        // Check if user is admin
        const isAdmin = ['school_admin', 'owner', 'super_admin'].includes(role);

        if (isAdmin) {
            // Admin filters
            if (filterRole) {
                whereClause.role = filterRole;
            }
            if (filterStatus) {
                whereClause.status = filterStatus;
            }
        } else {
            // Regular users only see their own leaves
            if (role === 'student' || role === 'parent') {
                const studentId = req.user.student_id || id;
                whereClause.student_id = studentId;
            } else {
                whereClause.user_id = id;
            }
        }

        const leaves = await LeaveRequest.findAll({
            where: whereClause,
            order: [['createdAt', 'DESC']],
            include: [
                {
                    model: User,
                    as: 'user',
                    attributes: ['id', 'name', 'username', 'role', 'phone']
                },
                {
                    model: Student,
                    as: 'student',
                    attributes: ['id', 'name', 'roll_number', 'admission_number'],
                    include: [
                        { model: Class, attributes: ['name'] },
                        { model: Section, attributes: ['name'] }
                    ]
                },
                {
                    model: User,
                    as: 'approver',
                    attributes: ['id', 'name']
                }
            ]
        });

        res.json(leaves);
    } catch (error) {
        console.error('Get leaves error:', error);
        res.status(500).json({ message: 'Failed to fetch leaves', error: error.message });
    }
};

// Approve or reject a leave
exports.updateLeaveStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, rejection_reason } = req.body;
        const { school_id, role: userRole, id: userId } = req.user;

        // Check admin permissions
        const isAdmin = ['school_admin', 'owner', 'super_admin'].includes(userRole);
        if (!isAdmin) {
            return res.status(403).json({ message: 'Unauthorized. Only school administrators can update leave status.' });
        }

        if (!status || !['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status. Status must be either "approved" or "rejected".' });
        }

        const leave = await LeaveRequest.findOne({
            where: { id, school_id }
        });

        if (!leave) {
            return res.status(404).json({ message: 'Leave request not found or access denied.' });
        }

        leave.status = status;
        leave.approved_by = userId;
        leave.approved_date = new Date();
        if (status === 'rejected') {
            leave.rejection_reason = rejection_reason || 'Not specified';
        } else {
            leave.rejection_reason = null;
        }

        await leave.save();

        res.json({ message: `Leave request has been ${status} successfully.`, leave });
    } catch (error) {
        console.error('Update leave status error:', error);
        res.status(500).json({ message: 'Failed to update leave status', error: error.message });
    }
};
