const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const BlockedIp = sequelize.define('BlockedIp', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    ip: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    },
    attempts: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
    },
    status: {
        type: DataTypes.ENUM('blocked', 'active'),
        defaultValue: 'active',
    },
    blockedAt: {
        type: DataTypes.DATE,
        allowNull: true,
    }
}, {
    timestamps: true,
    tableName: 'blocked_ips',
});

module.exports = BlockedIp;
