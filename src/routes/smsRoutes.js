const express = require('express');
const router = express.Router();
const smsController = require('../controllers/smsController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// Admin configurations and management (protected by session token & owner roles)
router.get('/keys', authenticateToken, authorizeRoles('owner', 'super_admin', 'school_admin'), smsController.getKeys);
router.post('/keys', authenticateToken, authorizeRoles('owner', 'super_admin', 'school_admin'), smsController.createKey);
router.delete('/keys/:id', authenticateToken, authorizeRoles('owner', 'super_admin', 'school_admin'), smsController.deleteKey);
router.get('/config', authenticateToken, authorizeRoles('owner', 'super_admin'), smsController.getConfig);
router.post('/config', authenticateToken, authorizeRoles('owner', 'super_admin'), smsController.saveConfig);

// School-scoped DLT override settings
router.get('/school-config', authenticateToken, smsController.getSchoolConfig);
router.post('/school-config', authenticateToken, smsController.saveSchoolConfig);
router.put('/school-config', authenticateToken, smsController.saveSchoolConfig);

// School-scoped SMS notification triggers config
router.get('/notifications-config', authenticateToken, smsController.getNotificationsConfig);
router.post('/notifications-config', authenticateToken, smsController.saveNotificationsConfig);
router.put('/notifications-config', authenticateToken, smsController.saveNotificationsConfig);

// Publicly exposable API gateway endpoints (authenticated via API key in query/body & IP validation)
router.get('/v2/sendSMS', smsController.gatewaySendSMS);
router.get('/sendSMSByGroupname', smsController.gatewaySendSMSByGroupname);
router.get('/getSMSCredit', smsController.gatewayGetSMSCredit);
router.get('/getDLR', smsController.gatewayGetDLR);
router.get('/getDLRReport', smsController.gatewayGetDLRReport);
router.get('/v2/gateways', smsController.gatewayGetGateways);

// Authenticated local SMS sending and group management
router.post('/send', authenticateToken, smsController.sendSms);
router.get('/groups', authenticateToken, smsController.getGroups);
router.post('/groups', authenticateToken, smsController.createGroup);
router.delete('/groups/:id', authenticateToken, smsController.deleteGroup);
router.get('/groups/:groupId/members', authenticateToken, smsController.getGroupMembers);
router.post('/groups/:groupId/members', authenticateToken, smsController.addGroupMember);
router.delete('/groups/:groupId/members/:memberId', authenticateToken, smsController.deleteGroupMember);
router.post('/groups/:groupId/members/import-contacts', authenticateToken, smsController.importContactsToGroup);

module.exports = router;
