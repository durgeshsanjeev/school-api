
const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkAndCreate() {
    console.log('Connecting to database...');
    console.log('DB_NAME:', process.env.DB_NAME);
    
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME
        });

        console.log('Connected!');

        const [tables] = await connection.query('SHOW TABLES');
        console.log('Current tables:', tables.map(t => Object.values(t)[0]));

        const sql = `
        CREATE TABLE IF NOT EXISTS sibling_discounts (
            id INT AUTO_INCREMENT PRIMARY KEY,
            school_id INT NOT NULL,
            child_count INT NOT NULL,
            discount_type ENUM('percentage', 'fixed') DEFAULT 'fixed',
            discount_value DECIMAL(10, 2) NOT NULL,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        );
        `;

        await connection.query(sql);
        console.log('Table sibling_discounts created successfully or already exists.');

        const [tablesAfter] = await connection.query('SHOW TABLES');
        console.log('Tables after sync:', tablesAfter.map(t => Object.values(t)[0]));

        await connection.end();
        process.exit(0);
    } catch (error) {
        console.error('FATAL ERROR:', error);
        process.exit(1);
    }
}

checkAndCreate();
