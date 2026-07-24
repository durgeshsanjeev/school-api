const { sequelize } = require('./src/config/database');

async function fix() {
  try {
    console.log('Starting DB fix...');
    await sequelize.query("ALTER TABLE schools ADD COLUMN month_wise_fee BOOLEAN DEFAULT true;");
    console.log('Added month_wise_fee');
  } catch (e) {
    console.log('month_wise_fee error:', e.message);
  }

  try {
    await sequelize.query("ALTER TABLE schools ADD COLUMN composition_wise_fee BOOLEAN DEFAULT false;");
    console.log('Added composition_wise_fee');
  } catch (e) {
    console.log('composition_wise_fee error:', e.message);
  }
  
  console.log('Fix complete.');
  process.exit(0);
}

fix();
