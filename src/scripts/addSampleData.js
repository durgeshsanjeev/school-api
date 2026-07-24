const bcrypt = require('bcryptjs');
const { sequelize, connectDB } = require('../config/database');
const User = require('../models/User');
const Class = require('../models/Class');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const initAssociations = require('../models/associations');

const addSampleData = async () => {
    try {
        await connectDB();
        initAssociations();

        // Get the school admin to find their school_id
        console.log('Finding school admin...');
        const adminUser = await User.findOne({
            where: { role: 'school_admin' },
            attributes: ['id', 'name', 'school_id']
        });

        if (!adminUser || !adminUser.school_id) {
            console.error('No school admin found or school_id missing');
            process.exit(1);
        }

        const schoolId = adminUser.school_id;
        console.log(`Found school admin: ${adminUser.name}, School ID: ${schoolId}`);

        // Check if classes already exist
        const existingClasses = await Class.count({ where: { school_id: schoolId } });
        if (existingClasses > 0) {
            console.log(`Classes already exist for this school (${existingClasses} classes found)`);
            console.log('Skipping class creation...');
        } else {
            // Create sample classes
            console.log('Creating sample classes...');
            const classNames = ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'];

            for (const className of classNames) {
                const newClass = await Class.create({
                    name: className,
                    school_id: schoolId,
                    status: 'active'
                });
                console.log(`✓ Created class: ${className}`);

                // Create Section A for each class
                await Section.create({
                    name: 'A',
                    class_id: newClass.id,
                    status: 'active'
                });
                console.log(`  ✓ Created section A for ${className}`);
            }
        }

        // Check if subjects already exist
        const existingSubjects = await Subject.count({ where: { school_id: schoolId } });
        if (existingSubjects > 0) {
            console.log(`Subjects already exist for this school (${existingSubjects} subjects found)`);
            console.log('Skipping subject creation...');
        } else {
            // Create sample subjects
            console.log('Creating sample subjects...');
            const subjects = [
                { name: 'Mathematics', code: 'MATH', type: 'theory' },
                { name: 'Science', code: 'SCI', type: 'theory' },
                { name: 'English', code: 'ENG', type: 'theory' },
                { name: 'Social Studies', code: 'SS', type: 'theory' },
                { name: 'Computer Lab', code: 'COMP', type: 'practical' }
            ];

            for (const subject of subjects) {
                await Subject.create({
                    ...subject,
                    school_id: schoolId,
                    status: 'active'
                });
                console.log(`✓ Created subject: ${subject.name} (${subject.code})`);
            }
        }

        console.log('\n✅ Sample data added successfully!');
        console.log('You can now refresh your Classes page.');
        process.exit(0);
    } catch (error) {
        console.error('Error adding sample data:', error);
        process.exit(1);
    }
};

addSampleData();
