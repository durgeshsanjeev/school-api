const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Medium = sequelize.define('Medium', {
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
    tableName: 'mediums',
});

module.exports = Medium;
