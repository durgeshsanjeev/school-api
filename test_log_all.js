const { Sequelize, DataTypes } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST,
        dialect: 'mysql',
        logging: (sql) => {
            console.log(`[${new Date().toISOString()}] ${sql}`);
        }
    }
);

const Class = sequelize.define('Class', {
    name: DataTypes.STRING
}, { tableName: 'classes' });

const TransportRoute = sequelize.define('TransportRoute', {
    name: DataTypes.STRING
}, { tableName: 'transport_routes' });

const Student = sequelize.define('Student', {
    name: DataTypes.STRING,
    class_id: DataTypes.INTEGER,
    transport_route_id: DataTypes.INTEGER
}, { tableName: 'students' });

Student.belongsTo(Class, { foreignKey: 'class_id' });
Student.belongsTo(TransportRoute, { foreignKey: 'transport_route_id', as: 'transportRoute' });

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');
        
        console.log('Starting Query...');
        const start = Date.now();
        await Student.findByPk(524, {
            include: [
                { model: Class },
                { model: TransportRoute, as: 'transportRoute' }
            ]
        });
        console.log(`Query finished in ${Date.now() - start} ms`);
        
    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
