const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const School = require('./School');
const Class = require('./Class');
const Section = require('./Section');
const Subject = require('./Subject');

const Exam = sequelize.define('Exam', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false
    },
    exam_type: {
        type: DataTypes.STRING,
        allowNull: false // e.g., 'Midterm', 'Final', 'Unit Test'
    },
    date: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    start_time: {
        type: DataTypes.TIME,
        allowNull: false
    },
    end_time: {
        type: DataTypes.TIME,
        allowNull: false
    },
    status: {
        type: DataTypes.ENUM('scheduled', 'completed', 'cancelled'),
        defaultValue: 'scheduled'
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    max_marks: {
        type: DataTypes.STRING,
        defaultValue: '100'
    },
    min_marks: {
        type: DataTypes.STRING,
        defaultValue: '0'
    },
    session_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'sessions',
            key: 'id'
        }
    }
}, {
    tableName: 'exams',
    timestamps: true
});

// Relationships
Exam.belongsTo(School, { foreignKey: 'school_id' });
Exam.belongsTo(Class, { foreignKey: 'class_id' });
Exam.belongsTo(Section, { foreignKey: 'section_id' });
Exam.belongsTo(Subject, { foreignKey: 'subject_id' });

module.exports = Exam;
