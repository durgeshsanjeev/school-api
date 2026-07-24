const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const School = sequelize.define('School', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    address: {
        type: DataTypes.TEXT,
        allowNull: true,
    },
    short_description: {
        type: DataTypes.TEXT,
        allowNull: true,
    },
    long_description: {
        type: DataTypes.TEXT,
        allowNull: true,
    },
    images: {
        type: DataTypes.TEXT, // Changed to TEXT to prevent JSON parsing errors on fetch
        allowNull: true,
        defaultValue: '[]',
        get() {
            const rawValue = this.getDataValue('images');
            if (!rawValue) return [];
            try {
                return typeof rawValue === 'string' ? JSON.parse(rawValue) : rawValue;
            } catch (e) {
                return [];
            }
        },
        set(value) {
            this.setDataValue('images', JSON.stringify(value));
        }
    },
    city_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'cities',
            key: 'id'
        }
    },
    state_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'states',
            key: 'id'
        }
    },
    country_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'countries',
            key: 'id'
        }
    },
    district_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'districts',
            key: 'id'
        }
    },
    city: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    state: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    country: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    district: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    pincode: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    phone: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    email: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    logo: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    owner_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'users',
            key: 'id',
        },
    },
    currency_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'currencies',
            key: 'id',
        },
    },
    subscription_plan_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'subscription_plans',
            key: 'id',
        },
    },
    student_limit: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    staff_limit: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },

    status: {
        type: DataTypes.ENUM('active', 'inactive', 'pending'),
        defaultValue: 'active',
    },
    report_card_template: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'Template 1',
    },
    admission_no_format: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'ADM-{YEAR}-{SEQ}',
    },
    scholar_no_format: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'SCH-{YEAR}-{SEQ}',
    },
    universal_code_format: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null, // null = use global system setting
    },
    month_wise_fee: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
    },
    composition_wise_fee: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
    },
    bypass_password: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: null,
    },
    bypass_password_expiry: {
        type: DataTypes.DATE,
        allowNull: true,
        defaultValue: null,
    },
    wallet_balance: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0.00,
    },
    sms_credits: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
    },
    calling_balance: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0.00,
    },
    whatsapp_credits: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
    },
    wallet_expiry: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        defaultValue: null,
    },
    custom_domain: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
    },
    translation_lang: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'hi',
    },
    sms_provider: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'messageindia',
    },
}, {
    timestamps: true,
    tableName: 'schools',
});

module.exports = School;
