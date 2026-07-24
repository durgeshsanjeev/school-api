
require('dotenv').config();
const { sequelize } = require('./src/config/database');
const SiblingDiscount = require('./src/models/SiblingDiscount');
const FeeDiscount = require('./src/models/FeeDiscount');
const initAssociations = require('./src/models/associations');

async function run() {
    console.log('Starting sync...');
    try {
        initAssociations();
        await sequelize.authenticate();
        console.log('Connected to DB');
        
        await SiblingDiscount.sync({ alter: true });
        console.log('SiblingDiscount table synced successfully');
        
        await FeeDiscount.sync({ alter: true });
        console.log('FeeDiscount table synced successfully');
        
        process.exit(0);
    } catch (error) {
        console.error('Sync failed:', error);
        process.exit(1);
    }
}

run();
