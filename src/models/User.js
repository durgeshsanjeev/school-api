const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const User = sequelize.define('User', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    username: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    role: {
        type: DataTypes.ENUM('owner', 'super_admin', 'school_admin', 'staff', 'teacher', 'driver'),
        allowNull: false,
        defaultValue: 'school_admin',
    },
    email: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
    },
    phone: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
    },
    permissions: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: {}, // e.g. { students: { create: true, read: true }, fees: { read: true } }
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    role_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    gender: {
        type: DataTypes.ENUM('male', 'female', 'other'),
        allowNull: true
    },
    dob: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    address: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    joining_date: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    qualification: {
        type: DataTypes.STRING,
        allowNull: true
    },
    designation: {
        type: DataTypes.STRING,
        allowNull: true
    }
}, {
    timestamps: true,
    paranoid: true,
    tableName: 'users',
    indexes: [
        { fields: ['school_id'] },
        { fields: ['role'] },
        { fields: ['school_id', 'role'] }
    ]
});

module.exports = User;
