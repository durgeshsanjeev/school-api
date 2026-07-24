const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Role = sequelize.define('Role', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    permissions: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
        // Structure: { students: { read: true, create: false... }, ... }
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    }
}, {
    tableName: 'roles',
    timestamps: true,
});

module.exports = Role;
