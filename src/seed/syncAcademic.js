const { sequelize, connectDB } = require('../config/database');
const SubjectAssignment = require('../models/SubjectAssignment');
const Timetable = require('../models/Timetable');

const syncAcademic = async () => {
    try {
        await connectDB();
        console.log('Syncing SubjectAssignment and Timetable...');
        await SubjectAssignment.sync({ alter: true });
        await Timetable.sync({ alter: true });
        console.log('Sync completed.');
        process.exit(0);
    } catch (error) {
        console.error('Sync error:', error);
        process.exit(1);
    }
};

syncAcademic();
