require('dotenv').config();
const { Sequelize, Op } = require('sequelize');
const bcrypt = require('bcryptjs');

const seq = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD || undefined, {
    host: process.env.DB_HOST,
    dialect: 'mysql',
    logging: false,
});

(async () => {
    await seq.authenticate();
    const username = 'owneradmind';
    const password = 'Durgesh@owneR8010';

    // Exactly what the auth controller does
    const [rows] = await seq.query(
        `SELECT id, username, password, role, deletedAt FROM users WHERE username LIKE '${username}'`
    );
    console.log('Users found:', rows.length);
    if (rows[0]) {
        const u = rows[0];
        console.log('username:', u.username);
        console.log('role:', u.role);
        console.log('deletedAt:', u.deletedAt);
        console.log('password length:', u.password ? u.password.length : 'NULL');
        console.log('password prefix:', u.password ? u.password.substring(0, 20) : 'NULL');
        const match = await bcrypt.compare(password, u.password);
        console.log('bcrypt compare result:', match);
    }

    // Also check via Sequelize model (as auth controller does)
    const User = require('../src/models/User');
    const School = require('../src/models/School');
    const SubscriptionPlan = require('../src/models/SubscriptionPlan');
    const Role = require('../src/models/Role');
    require('../src/models/associations')();

    const user = await User.findOne({
        where: {
            [Op.or]: [
                { username: { [Op.like]: username } },
                { email: { [Op.like]: username } },
                { phone: username }
            ]
        },
        paranoid: false
    });

    if (user) {
        console.log('\n--- Via Sequelize Model ---');
        console.log('Found user:', user.username, 'role:', user.role);
        console.log('password field length:', user.password ? user.password.length : 'NULL/UNDEFINED');
        console.log('password prefix:', user.password ? user.password.substring(0, 20) : 'NULL');
        const match2 = user.password ? await bcrypt.compare(password, user.password) : false;
        console.log('bcrypt match (model):', match2);
    } else {
        console.log('User NOT FOUND via Sequelize model!');
    }

    await seq.close();
})().catch(console.error);
