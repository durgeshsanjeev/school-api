const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ExamResult = sequelize.define('ExamResult', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    exam_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'exams',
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
    marks_obtained: {
        type: DataTypes.STRING, // String to allow 'AB', 'Absent' etc.
        allowNull: false
    },
    max_marks: {
        type: DataTypes.STRING,
        defaultValue: '100'
    },
    remarks: {
        type: DataTypes.STRING,
        allowNull: true
    },
    grade: {
        type: DataTypes.STRING,
        allowNull: true
    },
    school_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    session_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    }
}, {
    timestamps: true,
    tableName: 'exam_results',
    indexes: [
        { fields: ['exam_id'] },
        { fields: ['student_id'] },
        { fields: ['school_id'] },
        { fields: ['exam_id', 'student_id'], unique: true }
    ]
});

module.exports = ExamResult;
