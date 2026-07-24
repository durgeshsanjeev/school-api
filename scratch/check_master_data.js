const Country = require('../src/models/Country');
const State = require('../src/models/State');
const City = require('../src/models/City');
const Currency = require('../src/models/Currency');
const SubscriptionPlan = require('../src/models/SubscriptionPlan');
const { sequelize } = require('../src/config/database');

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const countries = await Country.findAll();
        const currencies = await Currency.findAll();
        const subscriptionPlans = await SubscriptionPlan.findAll();
        
        console.log('Countries:', countries.map(c => ({ id: c.id, name: c.name })));
        console.log('Currencies:', currencies.map(c => ({ id: c.id, name: c.name })));
        console.log('Subscription Plans:', subscriptionPlans.map(p => ({ id: p.id, name: p.name })));
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
