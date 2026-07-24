const { Router } = require('express');
const authController = require('../controllers/authController');
const { authenticateToken } = require('../middleware/auth');

const router = Router();

router.post('/login', authController.login);
router.get('/owners', authenticateToken, authController.getOwners);
router.get('/school-admins', authenticateToken, authController.getSchoolAdmins);
router.get('/me', authenticateToken, authController.getMe);
router.post('/change-password', authenticateToken, authController.changePassword);

module.exports = router;

