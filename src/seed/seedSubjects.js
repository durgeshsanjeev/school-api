const { sequelize, connectDB } = require('../config/database');
const Subject = require('../models/Subject');

const seedSubjects = async () => {
    try {
        await connectDB();
        await Subject.sync({ alter: true });

        const subjects = [
            { name: 'English', code: 'ENG', type: 'Theory' },
            { name: 'Hindi', code: 'HIN', type: 'Theory' },
            { name: 'Mathematics', code: 'MATH', type: 'Theory' },
            { name: 'Science', code: 'SCI', type: 'Theory' },
            { name: 'Social Science', code: 'SST', type: 'Theory' },
            { name: 'Physics', code: 'PHY', type: 'Both' },
            { name: 'Chemistry', code: 'CHEM', type: 'Both' },
            { name: 'Biology', code: 'BIO', type: 'Both' },
            { name: 'History', code: 'HIST', type: 'Theory' },
            { name: 'Geography', code: 'GEO', type: 'Theory' },
            { name: 'Civics', code: 'CIV', type: 'Theory' },
            { name: 'Economics', code: 'ECO', type: 'Theory' },
            { name: 'Computer Science', code: 'CS', type: 'Both' },
            { name: 'Physical Education', code: 'PE', type: 'Practical' },
            { name: 'Art', code: 'ART', type: 'Practical' },
            { name: 'Music', code: 'MUS', type: 'Practical' },
            { name: 'Dance', code: 'DAN', type: 'Practical' },
            { name: 'Environmental Studies', code: 'EVS', type: 'Theory' },
            { name: 'Sanskrit', code: 'SAN', type: 'Theory' }
        ];

        console.log('Seeding subjects...');

        // We assume school_id 1 is the default school as per other seeds
        const schoolId = 1;

        for (const subj of subjects) {
            // Check if exists to avoid duplicates if run multiple times
            const existing = await Subject.findOne({ where: { name: subj.name, school_id: schoolId } });
            if (!existing) {
                await Subject.create({
                    ...subj,
                    school_id: schoolId,
                    status: 'active'
                });
                console.log(`Created: ${subj.name}`);
            } else {
                console.log(`Skipped (Exists): ${subj.name}`);
            }
        }

        console.log('Subject seeding completed.');
        process.exit(0);
    } catch (error) {
        console.error('Seed error:', error);
        process.exit(1);
    }
};

seedSubjects();
