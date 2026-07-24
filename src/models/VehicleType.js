const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const VehicleType = sequelize.define('VehicleType', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active',
    }
}, {
    timestamps: true,
    tableName: 'vehicle_types'
});

module.exports = VehicleType;
