const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SmsApiKey = sequelize.define('SmsApiKey', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    apiKey: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true
    },
    ip: {
        type: DataTypes.STRING(255),
        allowNull: false,
        defaultValue: '*'
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    }
}, {
    tableName: 'sms_api_keys',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = SmsApiKey;
