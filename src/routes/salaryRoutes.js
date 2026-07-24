const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Salary = require('../models/Salary');
const Role = require('../models/Role');
const School = require('../models/School');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { Op } = require('sequelize');

// Get all staff salaries for a school (can filter by month/year)
router.get('/', authenticateToken, authorizeRoles('school_admin'), async (req, res) => {
    try {
        const { month, year, role_id } = req.query;
        const school_id = req.user.school_id;

        const whereClause = { school_id };
        if (month) whereClause.month = month;
        if (year) whereClause.year = year;

        const salaries = await Salary.findAll({
            where: whereClause,
            include: [
                {
                    model: User,
                    as: 'staff',
                    attributes: ['id', 'name', 'email', 'role', 'phone', 'designation']
                }
            ],
            order: [['createdAt', 'DESC']]
        });

        res.json(salaries);
    } catch (error) {
        console.error('Error fetching salaries:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Pay Salary (Create new salary record)
router.post('/pay', authenticateToken, authorizeRoles('school_admin'), async (req, res) => {
    try {
        const { staff_id, amount, month, year, day, payment_method, remarks } = req.body;
        const school_id = req.user.school_id;

        // Check if salary already paid for this month/year for this staff
        const existingSalary = await Salary.findOne({
            where: {
                staff_id,
                month,
                year,
                school_id
            }
        });

        if (existingSalary) {
            return res.status(400).json({ message: 'Salary already paid for this staff member for the selected month/year.' });
        }

        const newSalary = await Salary.create({
            staff_id,
            school_id,
            amount,
            month,
            year,
            day,
            payment_method,
            remarks,
            status: 'paid', // Default to paid immediately for now
            payment_date: new Date()
        });

        res.status(201).json(newSalary);
    } catch (error) {
        console.error('Error paying salary:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Get Salary History for a specific staff member
router.get('/history/:staffId', authenticateToken, authorizeRoles('school_admin'), async (req, res) => {
    try {
        const { staffId } = req.params;
        const school_id = req.user.school_id;

        const salaries = await Salary.findAll({
            where: {
                staff_id: staffId,
                school_id
            },
            order: [['year', 'DESC'], ['month', 'DESC']]
        });

        res.json(salaries);
    } catch (error) {
        console.error('Error fetching salary history:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// Get Staff List for Salary Payment (Users with roles other than student/guardian)
router.get('/staff-list', authenticateToken, authorizeRoles('school_admin'), async (req, res) => {
    try {
        const school_id = req.user.school_id;

        // Fetch users who are likely staff (teacher, staff, school_admin, etc but maybe not owner)
        // Adjust role logic as needed.
        const staffMembers = await User.findAll({
            where: {
                school_id,
                role: {
                    [Op.in]: ['teacher', 'staff', 'school_admin']
                }
            },
            attributes: ['id', 'name', 'role', 'designation', 'phone']
        });

        res.json(staffMembers);
    } catch (error) {
        console.error('Error fetching staff list:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
