const User = require('../src/models/User');
const { connectDB } = require('../src/config/database');

async function main() {
    await connectDB();
    const users = await User.findAll();
    console.log("Found users:");
    users.forEach(u => {
        console.log(`- Username: ${u.username}, Role: ${u.role}, Email: ${u.email}`);
    });
    process.exit(0);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
