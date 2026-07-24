const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/school-admin', dashboardController.getSchoolAdminStats);
router.get('/super-admin', dashboardController.getSuperAdminStats);
router.get('/teacher', dashboardController.getTeacherStats);
router.get('/stats', dashboardController.getDashboardStats);


module.exports = router;
