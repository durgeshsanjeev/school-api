const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Session = sequelize.define('Session', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    start_year: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    end_year: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    session_code: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    start_month: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    end_month: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active',
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    }
}, {
    timestamps: true,
    tableName: 'sessions',
});

module.exports = Session;
