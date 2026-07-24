const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const FeeDiscount = sequelize.define('FeeDiscount', {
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
        type: DataTypes.STRING,
        allowNull: false,
        // unique: true, // Unique per school ideally, but for now unique global is easier or handle in logic
    },
    type: {
        type: DataTypes.ENUM('percentage', 'fixed'),
        defaultValue: 'fixed',
    },
    value: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
    },
    description: {
        type: DataTypes.STRING,
        allowNull: true,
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
    tableName: 'fee_discounts',
    timestamps: true,
});

module.exports = FeeDiscount;
