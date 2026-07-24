const { connectDB } = require('../src/config/database');
const initAssociations = require('../src/models/associations');
const User = require('../src/models/User');
const School = require('../src/models/School');
const SubscriptionPlan = require('../src/models/SubscriptionPlan');
const Role = require('../src/models/Role');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');

async function test() {
    await connectDB();
    initAssociations();

    const username = 'owneradmind';
    const password = 'Durgesh@owneR8010';

    console.log('--- Step 1: Running User.findOne (DB Query) ---');
    const dbStart = Date.now();
    const user = await User.findOne({
        where: {
            [Op.or]: [
                { username: { [Op.like]: username } },
                { email: { [Op.like]: username } },
                { phone: username }
            ]
        },
        include: [
            {
                model: School,
                as: 'school',
                attributes: ['id', 'name', 'status', 'address', 'city', 'state', 'phone', 'email',
                    'logo', 'images', 'bypass_password', 'bypass_password_expiry'],
                include: [{
                    model: SubscriptionPlan,
                    as: 'subscriptionPlan',
                    attributes: ['id', 'name', 'price', 'duration_months']
                }]
            },
            {
                model: Role,
                as: 'userRole',
                attributes: ['permissions', 'name']
            }
        ],
        paranoid: false
    });
    const dbTime = Date.now() - dbStart;
    console.log(`User.findOne completed in ${dbTime}ms`);
    console.log(`User found: ${user ? user.username : 'No'}`);

    if (user) {
        console.log('--- Step 2: Running bcryptjs.compare ---');
        const bcryptStart = Date.now();
        const isMatch = await bcrypt.compare(password, user.password);
        const bcryptTime = Date.now() - bcryptStart;
        console.log(`bcryptjs.compare completed in ${bcryptTime}ms`);
        console.log(`Password matches: ${isMatch}`);
    }

    process.exit(0);
}

test().catch(err => {
    console.error(err);
    process.exit(1);
});
