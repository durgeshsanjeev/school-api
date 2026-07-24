const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const BloodGroup = sequelize.define('BloodGroup', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active',
    },
}, {
    timestamps: true,
    tableName: 'blood_groups',
});

module.exports = BloodGroup;
