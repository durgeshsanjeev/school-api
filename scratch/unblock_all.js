const BlockedIp = require('../src/models/BlockedIp');
const { connectDB } = require('../src/config/database');

const run = async () => {
    await connectDB();
    const count = await BlockedIp.destroy({ where: {} });
    console.log(`Cleared ${count} blocked IP records.`);
    process.exit(0);
};

run().catch(err => {
    console.error(err);
    process.exit(1);
});
