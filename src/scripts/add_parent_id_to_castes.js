const { sequelize } = require('../config/database');
const { QueryTypes } = require('sequelize');

async function addParentIdToCastes() {
    try {
        console.log('Starting migration: adding parent_id to castes table...');
        
        // Check if column exists
        const [results] = await sequelize.query("SHOW COLUMNS FROM castes LIKE 'parent_id'");
        
        if (results.length === 0) {
            await sequelize.query('ALTER TABLE castes ADD COLUMN parent_id INT NULL AFTER status');
            await sequelize.query('ALTER TABLE castes ADD CONSTRAINT fk_castes_parent FOREIGN KEY (parent_id) REFERENCES castes(id) ON DELETE SET NULL');
            console.log('Successfully added parent_id column to castes table.');
        } else {
            console.log('parent_id column already exists in castes table.');
        }
        
    } catch (error) {
        console.error('Migration failed:', error);
    } finally {
        await sequelize.close();
        process.exit(0);
    }
}

addParentIdToCastes();
