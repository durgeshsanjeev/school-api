const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const FeePayment = sequelize.define('FeePayment', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    student_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    fee_master_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    amount_paid: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
    },
    discount_amount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00,
        allowNull: true
    },
    coupon_code: {
        type: DataTypes.STRING,
        allowNull: true
    },
    payment_date: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
    },
    payment_mode: {
        type: DataTypes.ENUM('cash', 'online', 'cheque', 'other'),
        defaultValue: 'cash',
    },
    transaction_id: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    month: {
        type: DataTypes.INTEGER, // 1-12 (April to March usually)
        allowNull: true,
    },
    year: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    status: {
        type: DataTypes.ENUM('paid', 'partial', 'pending'),
        defaultValue: 'paid',
    },
    remarks: {
        type: DataTypes.TEXT,
        allowNull: true,
    },
    collected_by: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'users', // or 'students' if students can pay themselves? usually staff/admin
            key: 'id'
        }
    }
}, {
    tableName: 'fee_payments',
    timestamps: true,
    indexes: [
        { fields: ['student_id'] },
        { fields: ['school_id'] },
        { fields: ['fee_master_id'] },
        { fields: ['month', 'year'] }
    ]
});

module.exports = FeePayment;
