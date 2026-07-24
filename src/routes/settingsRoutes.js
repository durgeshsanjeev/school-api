const { Router } = require('express');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { getSetting, saveSetting } = require('../controllers/settingsController');

const router = Router();

// Only owner / super_admin can read or write global settings
router.get('/video-call/google-meet',
    authenticateToken,
    authorizeRoles('owner', 'super_admin'),
    (req, res) => getSetting({ ...req, params: { key: 'video_call.google_meet' } }, res)
);

router.post('/video-call/google-meet',
    authenticateToken,
    authorizeRoles('owner', 'super_admin'),
    (req, res) => saveSetting({ ...req, params: { key: 'video_call.google_meet' } }, res)
);

router.get('/video-call/zoom',
    authenticateToken,
    authorizeRoles('owner', 'super_admin'),
    (req, res) => getSetting({ ...req, params: { key: 'video_call.zoom' } }, res)
);

router.post('/video-call/zoom',
    authenticateToken,
    authorizeRoles('owner', 'super_admin'),
    (req, res) => saveSetting({ ...req, params: { key: 'video_call.zoom' } }, res)
);

// Wallet Packages Routes
router.get('/wallet/packages',
    authenticateToken,
    (req, res) => getSetting({ ...req, params: { key: 'wallet.packages' } }, res)
);

router.post('/wallet/packages',
    authenticateToken,
    authorizeRoles('owner', 'super_admin'),
    (req, res) => saveSetting({ ...req, params: { key: 'wallet.packages' } }, res)
);

// Wallet Pricing Routes
router.get('/wallet/pricing',
    authenticateToken,
    (req, res) => getSetting({ ...req, params: { key: 'wallet.pricing' } }, res)
);

router.post('/wallet/pricing',
    authenticateToken,
    authorizeRoles('owner', 'super_admin'),
    (req, res) => saveSetting({ ...req, params: { key: 'wallet.pricing' } }, res)
);

// System Default Currency Routes
router.get('/system/default-currency',
    authenticateToken,
    (req, res) => getSetting({ ...req, params: { key: 'system.default_currency' } }, res)
);

router.post('/system/default-currency',
    authenticateToken,
    authorizeRoles('owner', 'super_admin'),
    (req, res) => saveSetting({ ...req, params: { key: 'system.default_currency' } }, res)
);

module.exports = router;
