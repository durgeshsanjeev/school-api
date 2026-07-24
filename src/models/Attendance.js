const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Attendance = sequelize.define('Attendance', {
    id: {
        type: DataTypes.BIGINT,
        autoIncrement: true,
        primaryKey: true,
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'schools',
            key: 'id'
        }
    },
    student_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'students',
            key: 'id'
        }
    },
    class_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'classes',
            key: 'id'
        }
    },
    section_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'sections',
            key: 'id'
        }
    },
    session_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'sessions',
            key: 'id'
        }
    },
    date: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    status: {
        type: DataTypes.ENUM('present', 'absent', 'late', 'half-day', 'holiday'),
        allowNull: false,
        defaultValue: 'present'
    },
    remarks: {
        type: DataTypes.STRING,
        allowNull: true
    }
}, {
    tableName: 'attendances',
    timestamps: true,
    indexes: [
        {
            unique: true,
            fields: ['student_id', 'date']
        },
        {
            fields: ['school_id', 'class_id', 'date']
        }
    ]
});

module.exports = Attendance;
