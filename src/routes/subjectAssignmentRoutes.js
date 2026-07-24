const express = require('express');
const router = express.Router();
const controller = require('../controllers/subjectAssignmentController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/', controller.getAllAssignments);
router.post('/', authorizeRoles('school_admin', 'owner', 'super_admin'), controller.createAssignment);
router.put('/:id', authorizeRoles('school_admin', 'owner', 'super_admin'), controller.updateAssignment);
router.delete('/:id', authorizeRoles('school_admin', 'owner', 'super_admin'), controller.deleteAssignment);

module.exports = router;
