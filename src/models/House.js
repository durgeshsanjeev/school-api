const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const House = sequelize.define('House', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    color: {
        type: DataTypes.STRING,
        defaultValue: '#000000',
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active',
    },
    dress: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'schools',
            key: 'id'
        }
    },
}, {
    timestamps: true,
    tableName: 'houses',
});

module.exports = House;
