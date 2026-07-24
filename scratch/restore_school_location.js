const School = require('../src/models/School');
const { sequelize } = require('../src/config/database');

async function run() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        await School.update({
            country_id: 1,
            state_id: 4,
            city_id: 16,
            currency_id: 1,
            subscription_plan_id: 1
        }, {
            where: { id: 2 }
        });
        console.log('School ID 2 location and plan restored successfully.');
    } catch (e) {
        console.error(e);
    } finally {
        await sequelize.close();
    }
}
run();
