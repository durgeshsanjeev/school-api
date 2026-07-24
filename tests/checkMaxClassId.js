const { sequelize } = require('../src/config/database');
const Class = require('../src/models/Class');

async function checkClassIds() {
    try {
        await sequelize.authenticate();
        const classes = await Class.findAll({
            attributes: ['id', 'name', 'school_id']
        });
        console.log('Available Classes:', JSON.stringify(classes, null, 2));
    } catch (error) {
        console.error('Error fetching classes:', error);
    } finally {
        await sequelize.close();
    }
}

checkClassIds();
