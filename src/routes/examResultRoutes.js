const express = require('express');
const router = express.Router();
const controller = require('../controllers/examResultController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', controller.getResults);
router.post('/bulk', authorizeRoles('school_admin', 'owner', 'staff', 'teacher'), controller.bulkUpdateResults);

module.exports = router;
