const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const TransportRoute = sequelize.define('TransportRoute', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    start_point: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    end_point: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    vehicle_id: {
        type: DataTypes.INTEGER,
        allowNull: true, // A route might not have a vehicle assigned yet
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },
    stops: {
        type: DataTypes.JSON, // Array of { name, lat, lng, time }
        allowNull: true,
        defaultValue: []
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active'
    },
    monthly_fee: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
        defaultValue: 0.00
    },
    pickup_point: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    drop_point: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    // 'idle' | 'active'  — STRING so sync({ alter:true }) adds it cleanly
    trip_status: {
        type: DataTypes.STRING(10),
        allowNull: true,
        defaultValue: 'idle'
    },
    // 'pickup' | 'drop'
    trip_type: {
        type: DataTypes.STRING(10),
        allowNull: true,
    },
    trip_started_at: {
        type: DataTypes.DATE,
        allowNull: true,
    }


}, {
    timestamps: true,
    tableName: 'transport_routes'
});

module.exports = TransportRoute;
