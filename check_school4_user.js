const User = require('./src/models/User');
const { sequelize } = require('./src/config/database');

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const users = await User.findAll({
            where: { school_id: [3, 4] }
        });
        users.forEach(u => {
            console.log(`ID: ${u.id}, Username: ${u.username}, Role: ${u.role}, School ID: ${u.school_id}`);
        });
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
