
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
    CREATE TABLE IF NOT EXISTS fee_discounts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(255) NOT NULL,
        type ENUM('percentage', 'fixed') DEFAULT 'fixed',
        value DECIMAL(10, 2) NOT NULL,
        description VARCHAR(255),
        status ENUM('active', 'inactive') DEFAULT 'active',
        school_id INT NOT NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    );
    `;

    try {
        await connection.query(sql);
        console.log('Table fee_discounts created or already exists.');
    } catch (error) {
        console.error('Error creating table:', error);
    } finally {
        await connection.end();
    }
}

createTable();
