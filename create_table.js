
const mysql = require('mysql2/promise');
require('dotenv').config();

async function createTable() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    });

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

    try {
        await connection.query(sql);
        console.log('Table sibling_discounts created or already exists.');
    } catch (error) {
        console.error('Error creating table:', error);
    } finally {
        await connection.end();
    }
}

createTable();
