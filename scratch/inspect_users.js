const { connectDB } = require('../src/config/database');
const User = require('../src/models/User');

async function main() {
    await connectDB();
    const users = await User.findAll();
    console.log("=== Users ===");
    users.forEach(u => {
        console.log(`ID: ${u.id}, Name: ${u.name}, Username: ${u.username}, Role: ${u.role}, School ID: ${u.school_id}`);
    });
    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
