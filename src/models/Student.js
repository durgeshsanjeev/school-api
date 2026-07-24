const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Student = sequelize.define('Student', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    family_id: { type: DataTypes.STRING, allowNull: true },

    // Admission Details
    session_id: { type: DataTypes.INTEGER, allowNull: true }, // Logic to link to Session
    scholar_no: { type: DataTypes.STRING, allowNull: true },
    username: { type: DataTypes.STRING, allowNull: true, unique: true },
    password: { type: DataTypes.STRING, allowNull: true },
    parent_username: { type: DataTypes.STRING, allowNull: true },
    parent_password: { type: DataTypes.STRING, allowNull: true },
    admission_date: { type: DataTypes.DATEONLY, allowNull: true },
    house_id: { type: DataTypes.INTEGER, allowNull: true },
    selection_type: { type: DataTypes.STRING, allowNull: true }, // "Select" mapping
    medium: { type: DataTypes.STRING, allowNull: true },
    pen_id: { type: DataTypes.STRING, allowNull: true },
    apaar_id: { type: DataTypes.STRING, allowNull: true }, // APAAR/ABC ID
    father_aadhar: { type: DataTypes.STRING, allowNull: true },
    mother_aadhar: { type: DataTypes.STRING, allowNull: true },

    // Student Details
    name: { type: DataTypes.STRING, allowNull: false }, // Student Name*
    name_hindi: { type: DataTypes.STRING, allowNull: true },
    class_id: { type: DataTypes.INTEGER, allowNull: true }, // Class*
    section_id: { type: DataTypes.INTEGER, allowNull: true }, // Section*
    gender: { type: DataTypes.ENUM('male', 'female', 'other'), allowNull: true }, // Gender*
    religion: { type: DataTypes.STRING, allowNull: true },
    caste: { type: DataTypes.STRING, allowNull: true },
    sub_caste: { type: DataTypes.STRING, allowNull: true },
    category: { type: DataTypes.STRING, allowNull: true },
    is_handicapped: { type: DataTypes.BOOLEAN, defaultValue: false },
    admitted_class_id: { type: DataTypes.INTEGER, allowNull: true },
    date_of_birth: { type: DataTypes.DATEONLY, allowNull: true },
    mother_tongue: { type: DataTypes.STRING, allowNull: true },
    photo: { type: DataTypes.STRING, allowNull: true },
    blood_group: { type: DataTypes.STRING, allowNull: true },

    // Family Details
    father_name: { type: DataTypes.STRING, allowNull: true },
    mother_name: { type: DataTypes.STRING, allowNull: true },
    father_name_hindi: { type: DataTypes.STRING, allowNull: true },
    mother_name_hindi: { type: DataTypes.STRING, allowNull: true },
    father_qualification: { type: DataTypes.STRING, allowNull: true },
    mother_qualification: { type: DataTypes.STRING, allowNull: true },
    father_occupation: { type: DataTypes.STRING, allowNull: true },
    mother_occupation: { type: DataTypes.STRING, allowNull: true },
    father_mobile: { type: DataTypes.STRING, allowNull: true }, // * Required in UI
    mother_mobile: { type: DataTypes.STRING, allowNull: true },
    father_photo: { type: DataTypes.STRING, allowNull: true },
    mother_photo: { type: DataTypes.STRING, allowNull: true },
    sms_mobile: { type: DataTypes.STRING, allowNull: true }, // * Required in UI

    // Physical Details
    height: { type: DataTypes.STRING, allowNull: true },
    weight: { type: DataTypes.STRING, allowNull: true },

    // Guardian Details
    guardian_name: { type: DataTypes.STRING, allowNull: true },
    guardian_phone: { type: DataTypes.STRING, allowNull: true },
    guardian_relation: { type: DataTypes.STRING, allowNull: true },

    // Address
    school_id: { type: DataTypes.INTEGER, allowNull: false },
    address: { type: DataTypes.TEXT, allowNull: true },
    country: { type: DataTypes.STRING, allowNull: true },
    state: { type: DataTypes.STRING, allowNull: true },
    city: { type: DataTypes.STRING, allowNull: true },
    district: { type: DataTypes.STRING, allowNull: true },
    pincode: { type: DataTypes.STRING, allowNull: true },

    // Transport Details
    transport_route_id: { type: DataTypes.INTEGER, allowNull: true },
    transport_stop_id: { type: DataTypes.INTEGER, allowNull: true },

    // Existing fields
    roll_number: { type: DataTypes.STRING, allowNull: true },
    admission_number: { type: DataTypes.STRING, allowNull: true, unique: true },
    email: { type: DataTypes.STRING, allowNull: true },
    phone: { type: DataTypes.STRING, allowNull: true }, // Maybe map to sms_mobile?
    status: { type: DataTypes.ENUM('active', 'inactive'), defaultValue: 'active' },

    // Universal Code - auto-generated unique identifier
    universal_code: { type: DataTypes.STRING, allowNull: true, unique: true },

    // UDISE+ compliance metadata
    udise_data: {
        type: DataTypes.TEXT,
        allowNull: true,
        get() {
            const rawValue = this.getDataValue('udise_data');
            try {
                return rawValue ? JSON.parse(rawValue) : {};
            } catch (e) {
                return {};
            }
        },
        set(value) {
            this.setDataValue('udise_data', value ? JSON.stringify(value) : null);
        }
    },

}, {
    timestamps: true,
    paranoid: true,
    tableName: 'students',
    indexes: [
        { fields: ['school_id'] },
        { fields: ['class_id'] },
        { fields: ['family_id'] },
        { fields: ['status'] },
        { fields: ['school_id', 'class_id'] }
    ]
});

module.exports = Student;
