const express = require('express');
const router = express.Router();
const schoolController = require('../controllers/schoolController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// School routes
router.get('/', authenticateToken, schoolController.getAllSchools);
router.post('/', authenticateToken, authorizeRoles('super_admin', 'owner'), schoolController.createSchool);
router.get('/server-ip', authenticateToken, schoolController.getServerIp);
router.get('/blocked-ips', authenticateToken, authorizeRoles('super_admin', 'owner'), schoolController.getBlockedIps);
router.delete('/blocked-ips/:id', authenticateToken, authorizeRoles('super_admin', 'owner'), schoolController.deleteBlockedIp);
router.get('/:id', authenticateToken, schoolController.getSchoolById);
router.put('/:id', authenticateToken, authorizeRoles('super_admin', 'owner', 'school_admin'), schoolController.updateSchool);
router.delete('/:id', authenticateToken, authorizeRoles('super_admin', 'owner'), schoolController.deleteSchool);

// Generate Universal Codes for a school's students (bulk backfill)
router.post('/:id/generate-universal-codes', authenticateToken, authorizeRoles('super_admin', 'owner'), schoolController.generateUniversalCodes);

// Class routes
router.get('/:schoolId/classes', schoolController.getClassesBySchool);
router.post('/classes', schoolController.createClass);
router.put('/classes/:id', schoolController.updateClass);
router.delete('/classes/:id', schoolController.deleteClass);

// Section routes
router.get('/classes/:classId/sections', schoolController.getSectionsByClass);
router.post('/sections', schoolController.createSection);
router.put('/sections/:id', schoolController.updateSection);
router.delete('/sections/:id', schoolController.deleteSection);

module.exports = router;
