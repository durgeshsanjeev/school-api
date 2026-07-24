const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.post('/mark', authenticateToken, authorizeRoles('school_admin', 'teacher'), attendanceController.markAttendance);
router.get('/by-date', authenticateToken, authorizeRoles('school_admin', 'teacher'), attendanceController.getAttendanceByClassDate);
router.get('/student-report', authenticateToken, authorizeRoles('school_admin', 'teacher', 'student', 'parent'), attendanceController.getStudentAttendanceReport);
router.get('/school-report', authenticateToken, authorizeRoles('school_admin', 'super_admin', 'owner'), attendanceController.getSchoolDailyAttendanceReport);

module.exports = router;
