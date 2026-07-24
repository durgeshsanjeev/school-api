const { Sequelize } = require('sequelize');
const path = require('path');
const School = require('../src/models/School');
const User = require('../src/models/User');
const Currency = require('../src/models/Currency');
const Country = require('../src/models/Country');
const State = require('../src/models/State');
const District = require('../src/models/District');
const City = require('../src/models/City');
const Subject = require('../src/models/Subject');
const SubscriptionPlan = require('../src/models/SubscriptionPlan');

async function testFetch() {
    try {
        const schools = await School.findAll({
            include: [
                {
                    model: User,
                    as: 'owner',
                    attributes: ['id', 'name', 'username', 'role']
                },
                {
                    model: Currency,
                    attributes: ['id', 'name', 'code', 'symbol']
                },
                {
                    model: User,
                    as: 'admins',
                    attributes: ['id', 'name', 'username', 'role', 'permissions'],
                    where: { role: { [require('sequelize').Op.in]: ['school_admin', 'owner'] } },
                    required: false
                },
                {
                    model: Country,
                    as: 'countryDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: State,
                    as: 'stateDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: District,
                    as: 'districtDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: City,
                    as: 'cityDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: SubscriptionPlan,
                    as: 'subscriptionPlan',
                    attributes: ['id', 'name', 'price', 'duration_months']
                }
            ],
            order: [['createdAt', 'DESC']],
        });
        console.log('Successfully fetched schools count:', schools.length);
    } catch (err) {
        console.error('CRITICAL ERROR IN QUERY:');
        console.error(err);
    } finally {
        process.exit(0);
    }
}

testFetch();
