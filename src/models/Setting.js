const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

// Generic key-value settings store.
// `scope`  : 'global' | 'school'
// `key`    : e.g. 'video_call.google_meet'
// `value`  : JSON stringified object
const Setting = sequelize.define('Setting', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    scope: { type: DataTypes.ENUM('global', 'school'), defaultValue: 'global' },
    school_id: { type: DataTypes.INTEGER, allowNull: true },
    key: { type: DataTypes.STRING(120), allowNull: false },
    value: { type: DataTypes.TEXT('long'), allowNull: true }, // JSON string
}, {
    timestamps: true,
    tableName: 'settings',
    indexes: [
        { unique: true, fields: ['scope', 'school_id', 'key'] },
    ],
});

module.exports = Setting;
