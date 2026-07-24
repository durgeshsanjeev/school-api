const { sequelize } = require('../config/database');

async function ensureStudentColumns() {
    console.log('Checking Student table columns...');
    const studentColumns = [
        { name: 'height', type: 'VARCHAR(255) NULL' },
        { name: 'weight', type: 'VARCHAR(255) NULL' },
        { name: 'guardian_name', type: 'VARCHAR(255) NULL' },
        { name: 'guardian_phone', type: 'VARCHAR(255) NULL' },
        { name: 'guardian_relation', type: 'VARCHAR(255) NULL' },
        { name: 'email', type: 'VARCHAR(255) NULL' },
        { name: 'phone', type: 'VARCHAR(255) NULL' }
    ];

    for (const col of studentColumns) {
        try {
            await sequelize.query(`ALTER TABLE students ADD COLUMN ${col.name} ${col.type};`);
            console.log(`Added student column: ${col.name}`);
        } catch (error) {
            if (error.original && error.original.errno !== 1060) {
                console.error(`Error adding student column ${col.name}:`, error.message);
            }
        }
    }
    
    console.log('Checking School table columns...');
    const schoolColumns = [
        { name: 'month_wise_fee', type: 'BOOLEAN DEFAULT true' },
        { name: 'composition_wise_fee', type: 'BOOLEAN DEFAULT false' },
        { name: 'translation_lang', type: "VARCHAR(255) DEFAULT 'hi'" }
    ];

    for (const col of schoolColumns) {
        try {
            await sequelize.query(`ALTER TABLE schools ADD COLUMN ${col.name} ${col.type};`);
            console.log(`Added school column: ${col.name}`);
        } catch (error) {
            if (error.original && error.original.errno !== 1060) {
                console.error(`Error adding school column ${col.name}:`, error.message);
            }
        }
    }

    console.log('Checking FeeMaster table columns...');
    const feeMasterColumns = [
        { name: 'fee_frequency', type: "ENUM('monthly','onetime') NOT NULL DEFAULT 'monthly'" }
    ];
    for (const col of feeMasterColumns) {
        try {
            await sequelize.query(`ALTER TABLE fee_masters ADD COLUMN ${col.name} ${col.type};`);
            console.log(`Added fee_masters column: ${col.name}`);
        } catch (error) {
            if (error.original && error.original.errno !== 1060) {
                console.error(`Error adding fee_masters column ${col.name}:`, error.message);
            }
        }
    }

    console.log('Checking TransportRoute table columns...');
    const transportRouteColumns = [
        { name: 'pickup_point', type: 'VARCHAR(255) NULL' },
        { name: 'drop_point', type: 'VARCHAR(255) NULL' },
        { name: 'trip_status', type: 'VARCHAR(10) NULL DEFAULT "idle"' },
        { name: 'trip_type', type: 'VARCHAR(10) NULL' },
        { name: 'trip_started_at', type: 'DATETIME NULL' }
    ];
    for (const col of transportRouteColumns) {
        try {
            await sequelize.query(`ALTER TABLE transport_routes ADD COLUMN ${col.name} ${col.type};`);
            console.log(`Added transport_routes column: ${col.name}`);
        } catch (error) {
            if (error.original && error.original.errno !== 1060) {
                console.error(`Error adding transport_routes column ${col.name}:`, error.message);
            }
        }
    }

    console.log('Column check complete.');
}

module.exports = ensureStudentColumns;
