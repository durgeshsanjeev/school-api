const express = require('express');
const router = express.Router();
const leaveController = require('../controllers/leaveController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.post('/apply', leaveController.applyLeave);
router.get('/', leaveController.getLeaves);
router.put('/:id/status', leaveController.updateLeaveStatus);

module.exports = router;
