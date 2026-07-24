const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Section = sequelize.define('Section', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    class_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'classes',
            key: 'id',
        },
    },
    class_teacher_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'users',
            key: 'id',
        },
    },
    status: {
        type: DataTypes.ENUM('active', 'inactive'),
        defaultValue: 'active',
    },
}, {
    timestamps: true,
    tableName: 'sections',
    indexes: [
        { fields: ['class_id'] },
        { fields: ['class_teacher_id'] }
    ]
});

module.exports = Section;
