const express = require('express');
const router = express.Router();
const feeController = require('../controllers/feeController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

// Fee Types
router.get('/types', feeController.getFeeTypes);
router.post('/types', feeController.createFeeType);
router.put('/types/:id', feeController.updateFeeType);
router.delete('/types/:id', feeController.deleteFeeType);

// Fee Master
router.get('/masters', feeController.getFeeMaster);
router.post('/masters', feeController.createFeeMaster);
router.put('/masters/:id', feeController.updateFeeMaster);
router.delete('/masters/:id', feeController.deleteFeeMaster);

// Fee Collection
router.get('/student/:student_id', feeController.getStudentFees);
router.get('/family/:family_id', feeController.getFamilyFees);
router.post('/collect', feeController.collectFee);

// Discounts
router.get('/discounts', feeController.getFeeDiscounts);
router.post('/discounts', feeController.createFeeDiscount);
router.delete('/discounts/:id', feeController.deleteFeeDiscount);

// Sibling Discounts
router.get('/sibling-discounts', feeController.getSiblingDiscounts);
router.post('/sibling-discounts', feeController.createOrUpdateSiblingDiscount);
router.delete('/sibling-discounts/:id', feeController.deleteSiblingDiscount);
router.post('/sibling-discounts/reset', feeController.resetSiblingDiscounts);

// Reports
router.get('/reports', feeController.getFeeReports);

module.exports = router;
