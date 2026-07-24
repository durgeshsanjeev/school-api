const { sequelize, connectDB } = require('../config/database');
const User = require('../models/User');
const Class = require('../models/Class');
const School = require('../models/School');

const runDiag = async () => {
    try {
        await connectDB();
        console.log('Connected to DB');

        const users = await User.findAll({
            attributes: ['id', 'username', 'role', 'school_id']
        });
        console.log('--- USERS ---');
        console.table(users.map(u => u.toJSON()));

        const classes = await Class.findAll({
            attributes: ['id', 'name', 'school_id']
        });
        console.log('--- CLASSES ---');
        console.table(classes.map(c => c.toJSON()));

        const schools = await School.findAll({
            attributes: ['id', 'name']
        });
        console.log('--- SCHOOLS ---');
        console.table(schools.map(s => s.toJSON()));

        process.exit(0);
    } catch (error) {
        console.error('Diag error:', error);
        process.exit(1);
    }
};

runDiag();
