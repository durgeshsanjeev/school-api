
require('dotenv').config();
const { sequelize } = require('./src/config/database');
const { DataTypes } = require('sequelize');

const FeeDiscount = sequelize.define('FeeDiscount', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },
    code: { type: DataTypes.STRING, allowNull: false },
    type: { type: DataTypes.ENUM('percentage', 'fixed'), defaultValue: 'fixed' },
    value: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    description: { type: DataTypes.STRING, allowNull: true },
    status: { type: DataTypes.ENUM('active', 'inactive'), defaultValue: 'active' },
    school_id: { type: DataTypes.INTEGER, allowNull: false }
}, {
    tableName: 'fee_discounts',
    timestamps: true,
});

async function run() {
    try {
        await sequelize.authenticate();
        console.log('Connected');
        await FeeDiscount.sync({ alter: true });
        console.log('Synced FeeDiscount');
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
run();
