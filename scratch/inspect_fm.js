const { connectDB } = require('../src/config/database');
const FeeMaster = require('../src/models/FeeMaster');

async function main() {
    await connectDB();
    const fm = await FeeMaster.findByPk(66);
    console.log("Raw FeeMaster 66:", fm ? fm.get({ plain: true }) : "Not found");
    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
