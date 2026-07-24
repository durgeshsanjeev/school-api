const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Salary = sequelize.define('Salary', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    staff_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'users',
            key: 'id'
        }
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'schools',
            key: 'id'
        }
    },
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    month: {
        type: DataTypes.STRING, // e.g., "01-2025"
        allowNull: false
    },
    day: {
        type: DataTypes.INTEGER, // e.g. 1-31
        allowNull: false
    },
    year: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    status: {
        type: DataTypes.ENUM('paid', 'pending', 'processing'),
        defaultValue: 'paid'
    },
    payment_date: {
        type: DataTypes.DATEONLY,
        defaultValue: DataTypes.NOW
    },
    payment_method: {
        type: DataTypes.STRING,
        defaultValue: 'cash'
    },
    remarks: {
        type: DataTypes.TEXT,
        allowNull: true
    }
}, {
    timestamps: true,
    tableName: 'salaries',
    indexes: [
        {
            unique: true,
            fields: ['staff_id', 'month', 'year']
        }
    ]
});

module.exports = Salary;
