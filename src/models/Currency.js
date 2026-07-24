const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Currency = sequelize.define('Currency', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    code: {
        type: DataTypes.STRING(10),
        allowNull: false,
    },
    symbol: {
        type: DataTypes.STRING(10),
        allowNull: true,
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active',
    },
}, {
    timestamps: true,
    tableName: 'currencies',
});

module.exports = Currency;
