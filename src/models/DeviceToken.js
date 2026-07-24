const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const DeviceToken = sequelize.define('DeviceToken', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    token: {
        type: DataTypes.STRING(512),
        allowNull: false,
    },
    platform: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'android',
    },
    device_id: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    last_used: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    }
}, {
    timestamps: true,
    tableName: 'device_tokens',
    indexes: [
        {
            unique: true,
            fields: ['user_id', 'token']
        }
    ]
});

module.exports = DeviceToken;
