const { connectDB } = require('../src/config/database');
const Session = require('../src/models/Session');

async function main() {
    await connectDB();
    const session = await Session.findByPk(4);
    console.log("Raw Session 4:", session ? session.get({ plain: true }) : "Not found");
    const allSessions = await Session.findAll();
    console.log("All Sessions in DB:");
    allSessions.forEach(s => {
        console.log(`- ID: ${s.id}, Code: ${s.session_code}, Status: ${s.status}, School ID: ${s.school_id}`);
    });
    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
