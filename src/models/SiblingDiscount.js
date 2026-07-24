const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SiblingDiscount = sequelize.define('SiblingDiscount', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    child_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    discount_type: {
        type: DataTypes.ENUM('percentage', 'fixed'),
        defaultValue: 'fixed',
    },
    discount_value: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
    },
}, {
    tableName: 'sibling_discounts',
    timestamps: true,
});

module.exports = SiblingDiscount;
