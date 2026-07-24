const { Router } = require('express');
const authRoutes = require('./authRoutes');
const schoolRoutes = require('./schoolRoutes');
const masterRoutes = require('./masterRoutes');
const studentRoutes = require('./studentRoutes');

const dashboardRoutes = require('./dashboardRoutes');

const router = Router();

router.use('/auth', authRoutes);
router.use('/schools', schoolRoutes);
router.use('/master', masterRoutes);
router.use('/students', studentRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/staff', require('./staffRoutes'));
router.use('/roles', require('./roleRoutes'));
router.use('/teachers', require('./teacherRoutes'));
router.use('/fees', require('./feeRoutes'));
router.use('/academic', require('./academicRoutes'));
router.use('/reports', require('./reportRoutes'));
router.use('/exams', require('./examRoutes'));
router.use('/salary', require('./salaryRoutes'));
router.use('/attendance', require('./attendanceRoutes'));
router.use('/subject-teachers', require('./subjectAssignmentRoutes'));
router.use('/exam-results', require('./examResultRoutes'));
router.use('/transport', require('./transportRoutes'));
router.use('/notifications', require('./notificationRoutes'));
router.use('/certificates', require('./certificateRoutes'));
router.use('/settings', require('./settingsRoutes'));
router.use('/sms', require('./smsRoutes'));
router.use('/leave', require('./leaveRoutes'));

module.exports = router;