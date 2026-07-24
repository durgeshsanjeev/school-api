const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST,
        dialect: 'mysql',
        logging: false,
        pool: {
            // SEED_MODE=true caps max=1 to serialize DDL and prevent InnoDB deadlocks
            max: process.env.SEED_MODE === 'true' ? 1 : 20,
            min: process.env.SEED_MODE === 'true' ? 0 : 2,
            acquire: 120000, // 120s – needed for sync with many tables
            idle: 10000
        },
        dialectOptions: {
            connectTimeout: 10000  // 10s connection timeout
        }
    }
);

const connectDB = async () => {
    try {
        const mysql = require('mysql2/promise');
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
        });
        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\`;`);
        await connection.end();

        await sequelize.authenticate();
        console.log('Database connected successfully.');
    } catch (error) {
        console.error('Unable to connect to the database:', error);
    }
};

module.exports = { sequelize, connectDB };
