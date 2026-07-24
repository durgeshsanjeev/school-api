const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Occupation = sequelize.define('Occupation', {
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
    tableName: 'occupations',
});

module.exports = Occupation;
