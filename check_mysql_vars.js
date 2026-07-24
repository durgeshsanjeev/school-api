const { sequelize } = require('./src/config/database');

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        const [results] = await sequelize.query("SHOW VARIABLES LIKE 'skip_name_resolve'");
        console.log(results);
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
