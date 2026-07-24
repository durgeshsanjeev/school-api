const TransportRoute = require('../models/TransportRoute');
const TransportVehicle = require('../models/TransportVehicle');
const School = require('../models/School');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');

exports.getDrivers = async (req, res) => {
    try {
        const school_id = req.user.school_id;
        const drivers = await User.findAll({
            where: { 
                school_id, 
                [Op.or]: [
                    { role: 'driver' },
                    { '$userRole.name$': { [Op.like]: '%Driver%' } }
                ]
            },
            include: [{
                model: require('../models/Role'),
                as: 'userRole',
                attributes: ['name']
            }],
            attributes: ['id', 'name', 'phone', 'email', 'username', 'role']
        });
        res.json(drivers);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching drivers' });
    }
};

exports.getVehicles = async (req, res) => {
    try {
        const school_id = req.user.school_id;
        const vehicles = await TransportVehicle.findAll({
            where: { school_id },
            include: [{ model: require('../models/VehicleType'), as: 'vehicleType', attributes: ['id', 'name'] }],
            order: [['createdAt', 'DESC']]
        });

        // Attach driver username if found
        const vehiclesWithDriver = await Promise.all(vehicles.map(async (v) => {
            const vehicleData = v.toJSON();
            try {
                if (vehicleData.driver_phone) {
                    const driver = await User.findOne({
                        where: { phone: vehicleData.driver_phone, role: 'driver', school_id },
                        attributes: ['id', 'username']
                    });
                    if (driver) {
                        vehicleData.driver_username = driver.username;
                        if (!vehicleData.driver_user_id) {
                            vehicleData.driver_user_id = driver.id;
                        }
                    }
                }
            } catch (err) {
                console.error('Error fetching driver for vehicle ' + v.id, err);
            }
            return vehicleData;
        }));

        res.json(vehiclesWithDriver);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching vehicles', error: error.message, stack: error.stack });
    }
};

exports.createVehicle = async (req, res) => {
    const { sequelize } = require('../config/database');

    const t = await sequelize.transaction();

    try {
        const { vehicle_no, vehicle_number, driver_name, driver_phone, capacity, driver_username, driver_password, driver_email, driver_user_id, vehicle_type_id, routes } = req.body;
        const school_id = req.user.school_id;

        let driverUser = null;
        let finalUsername = driver_username;
        let password = driver_password;

        if (driver_user_id) {
            driverUser = await User.findByPk(driver_user_id, { transaction: t });
            if (driverUser) {
                // Ensure it's a driver
                if (driverUser.role !== 'driver') {
                    await driverUser.update({ role: 'driver' }, { transaction: t });
                }
                finalUsername = driverUser.username;
            }
        }

        if (!driverUser && (driver_email || driver_phone)) {
            const searchClause = [];
            if (driver_email) searchClause.push({ email: driver_email });
            if (driver_phone) searchClause.push({ phone: driver_phone });

            driverUser = await User.findOne({
                where: {
                    [Op.or]: searchClause,
                    school_id
                },
                transaction: t
            });

            if (driverUser) {
                if (driverUser.role !== 'driver') {
                    await driverUser.update({ role: 'driver' }, { transaction: t });
                }
                finalUsername = driverUser.username;
            }
        }

        if (!driverUser) {
            // Create new driver account
            if (!driver_phone && !driver_email) {
                await t.rollback();
                return res.status(400).json({ message: 'Driver phone or email is required to create an account.' });
            }

            const identifier = driver_email || driver_phone;
            password = driver_password || `driver_${identifier.slice(-4)}`;
            finalUsername = driver_username || `driver_${identifier.split('@')[0]}_${Math.floor(Math.random() * 1000)}`;

            const hashedPassword = await bcrypt.hash(password, 10);
            driverUser = await User.create({
                name: driver_name,
                username: finalUsername,
                password: hashedPassword,
                role: 'driver',
                phone: driver_phone,
                email: driver_email,
                school_id
            }, { transaction: t });
        }

        const newVehicle = await TransportVehicle.create({
            vehicle_no,
            vehicle_number,
            driver_name: driverUser.name, // Use user's name
            driver_phone: driverUser.phone,
            capacity,
            school_id,
            driver_user_id: driverUser.id,
            vehicle_type_id: vehicle_type_id || null
        }, { transaction: t });

        if (routes && Array.isArray(routes) && routes.length > 0) {
            await TransportRoute.update(
                { vehicle_id: newVehicle.id },
                { where: { id: { [Op.in]: routes }, school_id }, transaction: t }
            );
        }

        await t.commit();

        res.status(201).json({
            ...newVehicle.toJSON(),
            driver_credentials: {
                username: finalUsername,
                password: password || '********'
            },
            message: 'Vehicle created successfully.'
        });
    } catch (error) {
        if (t && !t.finished) await t.rollback();
        console.error('Create Vehicle Error:', error);
        res.status(500).json({ message: 'Error creating vehicle', error: error.message });
    }
};

exports.updateVehicle = async (req, res) => {
    try {
        const { id } = req.params;
        const { vehicle_no, vehicle_number, driver_name, driver_phone, capacity, status, driver_user_id, driver_email, vehicle_type_id, routes } = req.body;
        const school_id = req.user.school_id;

        const vehicle = await TransportVehicle.findOne({ where: { id, school_id } });
        if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

        let finalDriverUserId = driver_user_id || vehicle.driver_user_id;

        // If a new driver is being linked or specified by phone/email
        if (!driver_user_id && (driver_phone || driver_email)) {
            // Logic to find or create driver could be shared, but for update we usually just link or update linked info
            // For simplicity, if driver_user_id is not provided but phone/email is, we keep the existing link or allow the frontend to specify a new link
        }

        await vehicle.update({
            vehicle_no,
            vehicle_number,
            driver_name: driver_name || vehicle.driver_name,
            driver_phone: driver_phone || vehicle.driver_phone,
            capacity,
            status,
            driver_user_id: finalDriverUserId,
            vehicle_type_id: vehicle_type_id !== undefined ? vehicle_type_id : vehicle.vehicle_type_id
        });

        if (routes && Array.isArray(routes)) {
            // First clear all existing routes assigned to this vehicle
            await TransportRoute.update(
                { vehicle_id: null },
                { where: { vehicle_id: vehicle.id, school_id } }
            );
            // Then assign the newly selected routes
            if (routes.length > 0) {
                await TransportRoute.update(
                    { vehicle_id: vehicle.id },
                    { where: { id: { [Op.in]: routes }, school_id } }
                );
            }
        }

        res.json({ message: 'Vehicle updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error updating vehicle' });
    }
};

exports.deleteVehicle = async (req, res) => {
    try {
        const { id } = req.params;
        await TransportVehicle.destroy({ where: { id, school_id: req.user.school_id } });
        res.json({ message: 'Vehicle deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error deleting vehicle' });
    }
};

// Routes
exports.getRoutes = async (req, res) => {
    try {
        const school_id = req.user.school_id;

        // --- SELF-REPAIR BLOCK (Auto-Migration) ---
        // This ensures the new columns exist without requiring manual SQL execution
        try {
            const { sequelize } = require('../config/database');
            const [results] = await sequelize.query("SHOW COLUMNS FROM transport_routes LIKE 'pickup_point'");
            if (results.length === 0) {
                console.log('🔧 Auto-repairing transport_routes table...');
                await sequelize.query("ALTER TABLE transport_routes ADD COLUMN pickup_point VARCHAR(255) NULL");
                await sequelize.query("ALTER TABLE transport_routes ADD COLUMN drop_point VARCHAR(255) NULL");
                await sequelize.query("ALTER TABLE transport_routes ADD COLUMN trip_status VARCHAR(10) DEFAULT 'idle'");
                await sequelize.query("ALTER TABLE transport_routes ADD COLUMN trip_type VARCHAR(10) NULL");
                await sequelize.query("ALTER TABLE transport_routes ADD COLUMN trip_started_at DATETIME NULL");
                console.log('✅ Table repaired successfully.');
            }
        } catch (migrationError) {
            console.error('❌ Auto-migration failed:', migrationError.message);
        }
        // ------------------------------------------

        const routes = await TransportRoute.findAll({
            where: { school_id },
            include: [{ model: TransportVehicle, as: 'vehicle' }],
            order: [['createdAt', 'DESC']]
        });
        res.json(routes);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching routes', error: error.message, stack: error.stack });
    }
};

exports.createRoute = async (req, res) => {
    try {
        const { name, start_point, end_point, vehicle_id, stops, monthly_fee, pickup_point, drop_point } = req.body;
        const school_id = req.user.school_id;

        const newRoute = await TransportRoute.create({
            name, start_point, end_point, vehicle_id, stops, school_id, monthly_fee,
            pickup_point: pickup_point || start_point,
            drop_point: drop_point || end_point
        });
        res.status(201).json(newRoute);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error creating route' });
    }
};

exports.updateRoute = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, start_point, end_point, vehicle_id, stops, status, monthly_fee, pickup_point, drop_point } = req.body;

        await TransportRoute.update(
            { name, start_point, end_point, vehicle_id, stops, status, monthly_fee, pickup_point, drop_point },
            { where: { id, school_id: req.user.school_id } }
        );
        res.json({ message: 'Route updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error updating route' });
    }
};

exports.deleteRoute = async (req, res) => {
    try {
        const { id } = req.params;
        await TransportRoute.destroy({ where: { id, school_id: req.user.school_id } });
        res.json({ message: 'Route deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error deleting route' });
    }
};

exports.updateLocation = async (req, res) => {
    try {
        const { vehicle_id, lat, lng } = req.body;
        // In a real app, we should verify the user is the driver of this vehicle.
        // For now, allow school_admin or any authenticated user to simulate it.
        await TransportVehicle.update(
            { current_lat: lat, current_lng: lng, last_location_update: new Date() },
            { where: { id: vehicle_id } }
        );
        res.json({ message: 'Location updated' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error updating location' });
    }
};

exports.getVehicleLocation = async (req, res) => {
    try {
        const { id } = req.params;
        const vehicle = await TransportVehicle.findByPk(id, {
            attributes: ['id', 'current_lat', 'current_lng', 'last_location_update', 'vehicle_number']
        });
        if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });
        res.json(vehicle);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching location' });
    }
};
exports.stopTrip = async (req, res) => {
    try {
        const { id } = req.params;
        const school_id = req.user.school_id;

        const route = await TransportRoute.findOne({
            where: { id, school_id },
            include: [{ model: TransportVehicle, as: 'vehicle' }]
        });

        if (!route) return res.status(404).json({ message: 'Route not found' });

        if (route.vehicle) {
            await TransportVehicle.update(
                { current_lat: null, current_lng: null },
                { where: { id: route.vehicle.id } }
            );
        }
        await TransportRoute.update({ trip_status: 'idle' }, { where: { id, school_id } });
        res.json({ message: 'Trip stopped successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error stopping trip', error: error.message });
    }
};

exports.startTrip = async (req, res) => {
    try {
        const { id } = req.params;
        const { trip_type } = req.body; // 'pickup' or 'drop'
        const school_id = req.user.school_id;

        const route = await TransportRoute.findOne({
            where: { id, school_id },
            include: [{ model: TransportVehicle, as: 'vehicle' }]
        });

        if (!route) return res.status(404).json({ message: 'Route not found' });
        if (!route.vehicle_id) return res.status(400).json({ message: 'No vehicle assigned to this route' });

        await TransportRoute.update(
            { trip_status: 'active', trip_type: trip_type || 'pickup', trip_started_at: new Date() },
            { where: { id, school_id } }
        );

        res.json({ message: `Trip started (${trip_type || 'pickup'})` });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error starting trip', error: error.message });
    }
};
