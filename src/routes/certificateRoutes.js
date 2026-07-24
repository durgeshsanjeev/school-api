const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const certificateController = require('../controllers/certificateController');

router.post('/', authenticateToken, certificateController.issueCertificate);
router.get('/', authenticateToken, certificateController.getIssuedCertificates);

module.exports = router;
