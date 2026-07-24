const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const FeeMaster = sequelize.define('FeeMaster', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    fee_type_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    class_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    session_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
    },
    fee_frequency: {
        type: DataTypes.ENUM('monthly', 'onetime'),
        defaultValue: 'monthly',
        allowNull: false,
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    }
}, {
    tableName: 'fee_masters',
    timestamps: true,
    indexes: [
        { fields: ['fee_type_id'] },
        { fields: ['class_id'] },
        { fields: ['school_id'] },
        { fields: ['session_id'] }
    ]
});

module.exports = FeeMaster;
