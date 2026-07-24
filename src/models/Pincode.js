const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Pincode = sequelize.define('Pincode', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    code: {
        type: DataTypes.STRING, // String to handle leading zeros if necessary
        allowNull: false,
    },
    area: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    city_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'cities',
            key: 'id',
        },
    },
    district_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'districts',
            key: 'id',
        },
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active',
    },
}, {
    timestamps: true,
    tableName: 'pincodes',
    indexes: [
        { fields: ['city_id'] },
        { fields: ['district_id'] }
    ]
});

module.exports = Pincode;
