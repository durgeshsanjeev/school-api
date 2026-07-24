const Certificate = require('../src/models/Certificate');
const { connectDB, sequelize } = require('../src/config/database');

async function main() {
    await connectDB();
    try {
        console.log("Describing certificates table...");
        const [schema] = await sequelize.query("DESCRIBE certificates;");
        console.log(schema);
        
        console.log("Checking if table has rows...");
        const count = await Certificate.count();
        console.log(`Total certificates in database: ${count}`);
    } catch (e) {
        console.error("Error accessing certificates table:", e);
    }
    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
