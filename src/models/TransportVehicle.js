const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const TransportVehicle = sequelize.define('TransportVehicle', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    vehicle_no: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    vehicle_number: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    driver_name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    driver_phone: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    capacity: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive', 'maintenance'),
        defaultValue: 'active'
    },
    current_lat: {
        type: DataTypes.DECIMAL(10, 8),
        allowNull: true
    },
    current_lng: {
        type: DataTypes.DECIMAL(11, 8),
        allowNull: true
    },
    last_location_update: {
        type: DataTypes.DATE,
        allowNull: true
    },
    driver_user_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    vehicle_type_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'vehicle_types',
            key: 'id'
        }
    }
}, {
    timestamps: true,
    tableName: 'transport_vehicles'
});

module.exports = TransportVehicle;
