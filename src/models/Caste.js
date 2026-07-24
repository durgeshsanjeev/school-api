const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Caste = sequelize.define('Caste', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active',
    },
    parent_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'castes',
            key: 'id'
        }
    },
}, {
    timestamps: true,
    tableName: 'castes',
});

module.exports = Caste;
