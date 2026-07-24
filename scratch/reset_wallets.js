const { sequelize, connectDB } = require('../src/config/database');
const School = require('../src/models/School');

const run = async () => {
    try {
        await connectDB();
        
        console.log('Updating all existing schools to have wallet_balance = 0, sms_credits = 0, calling_balance = 0, whatsapp_credits = 0...');
        
        const [affectedCount] = await School.update({
            wallet_balance: 0.00,
            sms_credits: 0,
            calling_balance: 0.00,
            whatsapp_credits: 0
        }, {
            where: {} // Update all rows
        });
        
        console.log(`Successfully updated ${affectedCount} schools.`);
        process.exit(0);
    } catch (error) {
        console.error('Error resetting wallets:', error);
        process.exit(1);
    }
};

run();
