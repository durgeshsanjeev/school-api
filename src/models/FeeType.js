const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const FeeType = sequelize.define('FeeType', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true,
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active',
    }
}, {
    tableName: 'fee_types',
    timestamps: true,
});

module.exports = FeeType;
