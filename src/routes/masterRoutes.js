const express = require('express');
const router = express.Router();
const masterController = require('../controllers/masterController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

router.use(authenticateToken);

// Class routes
router.get('/classes', masterController.getAllClasses);
router.post('/classes', authorizeRoles('super_admin', 'owner', 'school_admin'), masterController.createClass);
router.put('/classes/:id', authorizeRoles('super_admin', 'owner', 'school_admin'), masterController.updateClass);
router.delete('/classes/:id', authorizeRoles('super_admin', 'owner', 'school_admin'), masterController.deleteClass);


// Section routes
router.get('/sections', masterController.getAllSections);
router.post('/sections', authorizeRoles('super_admin', 'owner', 'school_admin'), masterController.createSection);
router.put('/sections/:id', authorizeRoles('super_admin', 'owner', 'school_admin'), masterController.updateSection);
router.delete('/sections/:id', authorizeRoles('super_admin', 'owner', 'school_admin'), masterController.deleteSection);

// Country routes
router.get('/countries', masterController.getAllCountries);
router.post('/countries', authorizeRoles('super_admin', 'owner'), masterController.createCountry);
router.put('/countries/:id', authorizeRoles('super_admin', 'owner'), masterController.updateCountry);
router.delete('/countries/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteCountry);

// State routes
router.get('/states', masterController.getAllStates);
router.post('/states', authorizeRoles('super_admin', 'owner'), masterController.createState);
router.put('/states/:id', authorizeRoles('super_admin', 'owner'), masterController.updateState);
router.delete('/states/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteState);

// City routes
router.get('/cities', masterController.getAllCities);
router.post('/cities', authorizeRoles('super_admin', 'owner'), masterController.createCity);
router.put('/cities/:id', authorizeRoles('super_admin', 'owner'), masterController.updateCity);
router.delete('/cities/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteCity);

// District routes
router.get('/districts', masterController.getAllDistricts);
router.post('/districts', authorizeRoles('super_admin', 'owner'), masterController.createDistrict);
router.put('/districts/:id', authorizeRoles('super_admin', 'owner'), masterController.updateDistrict);
router.delete('/districts/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteDistrict);

// Pincode routes
router.get('/pincodes', masterController.getAllPincodes);
router.post('/pincodes', authorizeRoles('super_admin', 'owner'), masterController.createPincode);
router.put('/pincodes/:id', authorizeRoles('super_admin', 'owner'), masterController.updatePincode);
router.delete('/pincodes/:id', authorizeRoles('super_admin', 'owner'), masterController.deletePincode);

// Currency routes
router.get('/currencies', masterController.getAllCurrencies);
router.post('/currencies', authorizeRoles('super_admin', 'owner'), masterController.createCurrency);
router.put('/currencies/:id', authorizeRoles('super_admin', 'owner'), masterController.updateCurrency);
router.delete('/currencies/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteCurrency);

// Blood Group routes
router.get('/blood-groups', masterController.getAllBloodGroups);
router.post('/blood-groups', authorizeRoles('super_admin', 'owner'), masterController.createBloodGroup);
router.put('/blood-groups/:id', authorizeRoles('super_admin', 'owner'), masterController.updateBloodGroup);
router.delete('/blood-groups/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteBloodGroup);

// Occupation routes
router.get('/occupations', masterController.getAllOccupations);
router.post('/occupations', authorizeRoles('super_admin', 'owner'), masterController.createOccupation);
router.put('/occupations/:id', authorizeRoles('super_admin', 'owner'), masterController.updateOccupation);
router.delete('/occupations/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteOccupation);

// Religion routes
router.get('/religions', masterController.getAllReligions);
router.post('/religions', authorizeRoles('super_admin', 'owner'), masterController.createReligion);
router.put('/religions/:id', authorizeRoles('super_admin', 'owner'), masterController.updateReligion);
router.delete('/religions/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteReligion);

// Medium routes
router.get('/mediums', masterController.getAllMediums);
router.post('/mediums', authorizeRoles('super_admin', 'owner'), masterController.createMedium);
router.put('/mediums/:id', authorizeRoles('super_admin', 'owner'), masterController.updateMedium);
router.delete('/mediums/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteMedium);

// Category routes
router.get('/categories', masterController.getAllCategories);
router.post('/categories', authorizeRoles('super_admin', 'owner'), masterController.createCategory);
router.put('/categories/:id', authorizeRoles('super_admin', 'owner'), masterController.updateCategory);
router.delete('/categories/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteCategory);

// Caste routes
router.get('/castes', masterController.getAllCastes);
router.post('/castes', authorizeRoles('super_admin', 'owner'), masterController.createCaste);
router.put('/castes/:id', authorizeRoles('super_admin', 'owner'), masterController.updateCaste);
router.delete('/castes/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteCaste);

// House routes
router.get('/houses', masterController.getAllHouses);
router.post('/houses', authorizeRoles('super_admin', 'owner'), masterController.createHouse);
router.put('/houses/:id', authorizeRoles('super_admin', 'owner'), masterController.updateHouse);
router.delete('/houses/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteHouse);

// Session routes
router.get('/sessions', masterController.getAllSessions);
router.post('/sessions', authorizeRoles('super_admin', 'owner'), masterController.createSession);
router.put('/sessions/:id', authorizeRoles('super_admin', 'owner', 'school_admin'), masterController.updateSession);
router.delete('/sessions/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteSession);

// Subscription Plan routes
router.get('/subscription-plans', authorizeRoles('super_admin', 'owner'), masterController.getAllSubscriptionPlans);
router.post('/subscription-plans', authorizeRoles('super_admin', 'owner'), masterController.createSubscriptionPlan);
router.put('/subscription-plans/:id', authorizeRoles('super_admin', 'owner'), masterController.updateSubscriptionPlan);
router.delete('/subscription-plans/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteSubscriptionPlan);


// Subject routes
router.get('/subjects', masterController.getAllSubjects);
router.post('/subjects', authorizeRoles('super_admin', 'owner'), masterController.createSubject);
router.put('/subjects/:id', authorizeRoles('super_admin', 'owner'), masterController.updateSubject);
router.delete('/subjects/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteSubject);

// Vehicle Type routes
router.get('/vehicle-types', masterController.getAllVehicleTypes);
router.post('/vehicle-types', authorizeRoles('super_admin', 'owner'), masterController.createVehicleType);
router.put('/vehicle-types/:id', authorizeRoles('super_admin', 'owner'), masterController.updateVehicleType);
router.delete('/vehicle-types/:id', authorizeRoles('super_admin', 'owner'), masterController.deleteVehicleType);

// System Settings routes (global config — owner/super_admin only)
router.get('/system-settings', authorizeRoles('super_admin', 'owner'), masterController.getSystemSettings);
router.put('/system-settings', authorizeRoles('super_admin', 'owner'), masterController.updateSystemSettings);

module.exports = router;

