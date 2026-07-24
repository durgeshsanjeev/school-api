/**
 * Migration: Add pickup_point, drop_point, trip_status, trip_type, trip_started_at
 *            to transport_routes table.
 *
 * Run once with:  node src/scripts/add_transport_route_columns.js
 */

const { sequelize } = require('../src/config/database');

async function migrate() {
    const qi = sequelize.getQueryInterface();

    const tableDesc = await qi.describeTable('transport_routes').catch(() => null);
    if (!tableDesc) {
        console.error('❌  Table transport_routes not found. Make sure the server has run sync at least once.');
        process.exit(1);
    }

    const { DataTypes } = require('sequelize');

    const columns = [
        { name: 'pickup_point',    type: DataTypes.STRING,     allowNull: true },
        { name: 'drop_point',      type: DataTypes.STRING,     allowNull: true },
        { name: 'trip_status',     type: DataTypes.STRING(10), allowNull: true, defaultValue: 'idle' },
        { name: 'trip_type',       type: DataTypes.STRING(10), allowNull: true },
        { name: 'trip_started_at', type: DataTypes.DATE,       allowNull: true },
    ];

    for (const col of columns) {
        if (tableDesc[col.name]) {
            console.log(`⏭  Column "${col.name}" already exists — skipping.`);
            continue;
        }
        try {
            await qi.addColumn('transport_routes', col.name, {
                type: col.type,
                allowNull: col.allowNull ?? true,
                defaultValue: col.defaultValue ?? null,
            });
            console.log(`✅  Added column "${col.name}"`);
        } catch (err) {
            console.error(`❌  Failed to add column "${col.name}":`, err.message);
        }
    }

    await sequelize.close();
    console.log('\nMigration complete.');
}

migrate().catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
});
