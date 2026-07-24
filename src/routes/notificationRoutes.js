const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { authenticateToken } = require('../middleware/auth');
const DeviceToken = require('../models/DeviceToken');

router.post('/register-token', authenticateToken, notificationController.registerToken);
router.post('/unregister-token', authenticateToken, notificationController.unregisterToken);
router.post('/send', authenticateToken, notificationController.sendNotification);
router.post('/send-fee-due', authenticateToken, notificationController.sendFeeDueNotification);
router.post('/calls/deduct', authenticateToken, notificationController.deductCallBalance);
router.post('/sms/deduct', authenticateToken, notificationController.deductSmsBalance);
router.post('/whatsapp/deduct', authenticateToken, notificationController.deductWhatsappBalance);

router.get('/', authenticateToken, notificationController.getNotifications);
router.get('/unread-count', authenticateToken, notificationController.getUnreadCount);
router.post('/:id/read', authenticateToken, notificationController.markAsRead);

router.get('/debug-tokens', authenticateToken, async (req, res) => {
    try {
        const tokens = await DeviceToken.findAll();
        res.json({ count: tokens.length, tokens });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/fix-db', async (req, res) => {
    try {
        const { sequelize } = require('../config/database');
        await sequelize.query('ALTER TABLE notifications DROP FOREIGN KEY notifications_ibfk_2');
        res.json({ message: 'Constraint dropped successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Error dropping constraint', error: error.message });
    }
});

router.get('/debug-students', async (req, res) => {
    try {
        const Class = require('../models/Class');
        const classes = await Class.findAll({ attributes: ['id', 'name', 'school_id'] });
        res.json({ classes });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
