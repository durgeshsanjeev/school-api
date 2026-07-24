const express = require('express');
const router = express.Router();
const transportController = require('../controllers/transportController');
const { authenticateToken } = require('../middleware/auth');

// Drivers
router.get('/drivers', authenticateToken, transportController.getDrivers);

// Vehicles
router.get('/vehicles', authenticateToken, transportController.getVehicles);
router.post('/vehicles', authenticateToken, transportController.createVehicle);
router.put('/vehicles/:id', authenticateToken, transportController.updateVehicle);
router.delete('/vehicles/:id', authenticateToken, transportController.deleteVehicle);

// Routes
router.get('/routes', authenticateToken, transportController.getRoutes);
router.post('/routes', authenticateToken, transportController.createRoute);
router.put('/routes/:id', authenticateToken, transportController.updateRoute);
router.delete('/routes/:id', authenticateToken, transportController.deleteRoute);
router.post('/routes/:id/stop', authenticateToken, transportController.stopTrip);
router.post('/routes/:id/start', authenticateToken, transportController.startTrip);


// Location
router.post('/location', authenticateToken, transportController.updateLocation);
router.get('/vehicle/:id/location', authenticateToken, transportController.getVehicleLocation);

module.exports = router;
