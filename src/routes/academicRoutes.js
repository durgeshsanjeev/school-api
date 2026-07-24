const express = require('express');
const router = express.Router();
const academicController = require('../controllers/academicController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.get('/sync-db', academicController.syncDB);
router.use(authenticateToken);

// Subject Assignment Routes
router.get('/assignments', academicController.getAssignments);
router.post('/assignments', authorizeRoles('school_admin', 'super_admin', 'owner', 'staff', 'teacher'), academicController.assignSubject);
router.put('/assignments/:id', authorizeRoles('school_admin', 'super_admin', 'owner', 'staff', 'teacher'), academicController.updateAssignment);
router.delete('/assignments/:id', authorizeRoles('school_admin', 'super_admin', 'owner', 'staff', 'teacher'), academicController.deleteAssignment);

// Timetable Routes
router.get('/timetable', academicController.getTimetable);
router.post('/timetable', authorizeRoles('school_admin', 'super_admin', 'owner', 'staff', 'teacher'), academicController.saveTimetableEntry);
router.put('/timetable/:id', authorizeRoles('school_admin', 'super_admin', 'owner', 'staff', 'teacher'), academicController.updateTimetableEntry);
router.delete('/timetable/:id', authorizeRoles('school_admin', 'super_admin', 'owner', 'staff', 'teacher'), academicController.deleteTimetableEntry);

router.get('/sync-db', academicController.syncDB);

module.exports = router;
