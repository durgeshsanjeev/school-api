const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SmsGroupMember = sequelize.define('SmsGroupMember', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    group_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    name: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    mobile: {
        type: DataTypes.STRING(50),
        allowNull: false
    }
}, {
    tableName: 'sms_group_members',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = SmsGroupMember;
