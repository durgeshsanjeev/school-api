const express = require('express');
const router = express.Router();
const examController = require('../controllers/examController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', examController.getAllExams);
router.get('/:id', examController.getExamById);
router.post('/', authorizeRoles('school_admin', 'owner', 'staff', 'teacher'), examController.createExam);
router.put('/:id', authorizeRoles('school_admin', 'owner', 'staff', 'teacher'), examController.updateExam);
router.delete('/:id', authorizeRoles('school_admin', 'owner', 'staff', 'teacher'), examController.deleteExam);

module.exports = router;
