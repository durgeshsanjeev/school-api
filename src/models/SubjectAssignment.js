const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SubjectAssignment = sequelize.define('SubjectAssignment', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    class_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'classes',
            key: 'id',
        },
    },
    section_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'sections',
            key: 'id',
        },
    },
    subject_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'subjects',
            key: 'id',
        },
    },
    teacher_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'users',
            key: 'id',
        },
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'schools',
            key: 'id',
        },
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active',
    },
    show_in_report_card: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
    },
}, {
    timestamps: true,
    tableName: 'subject_assignments',
    indexes: [
        { fields: ['class_id'] },
        { fields: ['section_id'] },
        { fields: ['subject_id'] },
        { fields: ['teacher_id'] },
        { fields: ['school_id'] }
    ]
});

module.exports = SubjectAssignment;
