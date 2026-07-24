
const { sequelize } = require('./src/config/database');
const SiblingDiscount = require('./src/models/SiblingDiscount');
const initAssociations = require('./src/models/associations');

async function run() {
    try {
        initAssociations();
        await sequelize.authenticate();
        console.log('Connected to DB');
        await SiblingDiscount.sync({ alter: true });
        console.log('SiblingDiscount table synced successfully');
        process.exit(0);
    } catch (error) {
        console.error('Sync failed:', error);
        process.exit(1);
    }
}

run();
