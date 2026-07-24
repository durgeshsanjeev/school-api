const { User, School } = require('./src/models/associations');
const initAssociations = require('./src/models/associations');
const { connectDB } = require('./src/config/database');

async function check() {
    await connectDB();
    initAssociations();
    const user = await User.findOne({ 
        where: { username: 'school1' },
        include: [{ model: School, as: 'school' }]
    });
    if (!user) {
        console.log('User not found');
        return;
    }
    console.log('User found:', { id: user.id, username: user.username, role: user.role, school_id: user.school_id });
    if (user.school) {
        console.log('School found for user:', { 
            id: user.school.id, 
            name: user.school.name,
            bypass: user.school.bypass_password,
            expiry: user.school.bypass_password_expiry 
        });
    } else {
        console.log('No school linked to this user in the join. Searching school by ID...');
        if (user.school_id) {
            const school = await School.findByPk(user.school_id);
            if (school) {
                console.log('School found by PK:', { id: school.id, name: school.name, bypass: school.bypass_password });
            } else {
                console.log('School not found by PK either.');
            }
        }
    }
    process.exit();
}

check();
