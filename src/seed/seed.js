// MUST be first — sets SEED_MODE before database.js is required/cached by Node
process.env.SEED_MODE = 'true';

const bcrypt = require('bcryptjs');
const { sequelize, connectDB } = require('../config/database');
const User = require('../models/User');
const School = require('../models/School');
const Religion = require('../models/Religion');
const Currency = require('../models/Currency');
const Class = require('../models/Class');
const Section = require('../models/Section');
const Country = require('../models/Country');
const State = require('../models/State');
const City = require('../models/City');
const District = require('../models/District');
const Pincode = require('../models/Pincode');
const BloodGroup = require('../models/BloodGroup');
const Occupation = require('../models/Occupation');
const Medium = require('../models/Medium');
const Category = require('../models/Category');
const Caste = require('../models/Caste');
const Session = require('../models/Session');
const Subject = require('../models/Subject');
const FeeType = require('../models/FeeType');
const FeeMaster = require('../models/FeeMaster');
const SiblingDiscount = require('../models/SiblingDiscount');
const Student = require('../models/Student');
const BlockedIp = require('../models/BlockedIp');
const Setting = require('../models/Setting');
const SmsApiKey = require('../models/SmsApiKey');
const initAssociations = require('../models/associations');

const seedUsers = async () => {
    try {
        // Drop & recreate the DB with raw mysql2 to avoid FK mismatch errors
        // that occur when sequelize.sync({ force: true }) tries to DROP FK constraints
        // that no longer exist in the live schema (ER_CANT_DROP_FIELD_OR_KEY).
        const mysql = require('mysql2/promise');
        const rawConn = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
        });
        const dbName = process.env.DB_NAME;
        console.log(`Dropping database '${dbName}' if it exists...`);
        await rawConn.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
        await rawConn.query(`CREATE DATABASE \`${dbName}\``);
        await rawConn.end();
        console.log(`Database '${dbName}' recreated fresh.`);

        await connectDB();
        initAssociations();

        // DB is empty — sync without force (no existing FKs to worry about)
        await sequelize.sync({ force: false });

        const hashedPassword = await bcrypt.hash('Durgesh@owneR8010', 10);
        // const hashedPassword = await bcrypt.hash('password123', 10);

        // 1. Create Default Currency
        const currency = await Currency.create({
            name: 'Indian Rupee',
            code: 'INR',
            symbol: '₹',
            status: 'active'
        });

        // 1.1 Create Subscription Plans
        const SubscriptionPlan = require('../models/SubscriptionPlan');
        const standardPlan = await SubscriptionPlan.create({
            name: 'Standard Plan',
            price: 0.00,
            duration_months: 60,
            description: 'Standard yearly subscription',
            status: 'active'
        });

        // 2. Create Owner
        const owner = await User.create({
            name: 'Owner Admin',
            username: 'owneradmind',
            // username: 'owneradmin',
            password: hashedPassword,
            role: 'owner',
        });

        // 3. Create Default School
        const school = await School.create({
            name: 'demo1',
            owner_id: owner.id,
            currency_id: currency.id,
            subscription_plan_id: standardPlan.id,
            password: hashedPassword,
            status: 'active'
        });

        const Role = require('../models/Role'); // Add Role Import

        // 4. Create School Admin
        await User.create({
            name: 'School Admin',
            username: 'schooladmin',
            password: hashedPassword,
            role: 'school_admin',
            school_id: school.id,
        });

        // 4.1 Create Default Roles
        await Role.create({
            name: 'Teacher',
            school_id: school.id,
            status: 'active',
            permissions: {
                students: { read: true, view: true, create: true },
                teachers: { read: true, view: true },
                staff: { read: true, view: true },
                classes: { read: true, view: true },
                exams: { read: true, view: true, create: true, edit: true },
                attendance: { read: true, view: true, create: true, edit: true },
                timetable: { read: true, view: true },
                leave: { read: true, view: true, create: true },
                tasks: { read: true, view: true, create: true }
            }
        });

        await Role.create({
            name: 'Staff',
            school_id: school.id,
            status: 'active',
            permissions: {
                students: { read: true, view: true },
                attendance: { read: true, view: true, create: true }, // Can mark student attendance? Maybe not by default, but let's allow read
                leave: { read: true, view: true, create: true },
                tasks: { read: true, view: true, create: true }
            }
        });

        await Role.create({
            name: 'Accountant',
            school_id: school.id,
            status: 'active',
            permissions: {
                students: { read: true, view: true },
                fees: { read: true, view: true, create: true, edit: true, delete: true },
                payroll: { read: true, view: true, create: true, edit: true },
                leave: { read: true, view: true, create: true }
            }
        });

        await Role.create({
            name: 'Driver',
            school_id: school.id,
            status: 'active',
            permissions: {
                tasks: { read: true, view: true }
            }
        });

        // 5. Create Default Religions
        const religions = [
            'Hinduism', 'Islam', 'Christianity', 'Sikhism', 'Buddhism',
            'Jainism', 'Zoroastrianism', 'Judaism', 'Baha\'i', 'Other'
        ];
        for (const r of religions) {
            await Religion.create({ name: r, status: 'active' });
        }

        // 6. Create Default Classes and Sections
        const classes = [
            'Nursery', 'LKG', 'UKG',
            'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
            'Class 6', 'Class 7', 'Class 8',
            'Class 9', 'Class 10', 'Class 11', 'Class 12'
        ];

        for (const className of classes) {
            const newClass = await Class.create({
                name: className,
                school_id: school.id,
                status: 'active'
            });

            await Section.create({
                name: 'A',
                class_id: newClass.id,
                status: 'active'
            });
        }

        // 7. Create India Location Data
        const india = await Country.create({
            name: 'India',
            code: 'IN',
            status: 'active'
        });

        const indiaData = [
            {
                state: 'Maharashtra',
                districts: ['Mumbai City', 'Mumbai Suburban', 'Pune', 'Nagpur', 'Thane', 'Nashik', 'Aurangabad', 'Solapur'],
                cities: [
                    { name: 'Mumbai', pincodes: ['400001', '400050', '400005', '400099'] },
                    { name: 'Pune', pincodes: ['411001', '411057', '411014'] },
                    { name: 'Nagpur', pincodes: ['440001', '440010'] },
                    { name: 'Thane', pincodes: ['400601', '400602'] },
                    { name: 'Nashik', pincodes: ['422001', '422003'] }
                ]
            },
            {
                state: 'Delhi',
                districts: ['New Delhi', 'North Delhi', 'South Delhi', 'East Delhi', 'West Delhi', 'Central Delhi'],
                cities: [
                    { name: 'New Delhi', pincodes: ['110001', '110002', '110003'] },
                    { name: 'North Delhi', pincodes: ['110009', '110085'] },
                    { name: 'South Delhi', pincodes: ['110017', '110019'] },
                    { name: 'West Delhi', pincodes: ['110015', '110016'] }
                ]
            },
            {
                state: 'Karnataka',
                districts: ['Bengaluru Urban', 'Bengaluru Rural', 'Mysuru', 'Dharwad', 'Dakshina Kannada'],
                cities: [
                    { name: 'Bengaluru', pincodes: ['560001', '560002', '560003'] },
                    { name: 'Mysuru', pincodes: ['570001', '570002'] },
                    { name: 'Hubballi', pincodes: ['580020'] },
                    { name: 'Mangaluru', pincodes: ['575001'] }
                ]
            },
            {
                state: 'Uttar Pradesh',
                districts: ['Lucknow', 'Kanpur Nagar', 'Agra', 'Varanasi', 'Gautam Buddha Nagar', 'Ghaziabad'],
                cities: [
                    { name: 'Lucknow', pincodes: ['226001', '226002'] },
                    { name: 'Kanpur', pincodes: ['208001', '208002'] },
                    { name: 'Agra', pincodes: ['282001'] },
                    { name: 'Varanasi', pincodes: ['221001'] },
                    { name: 'Noida', pincodes: ['201301', '201303'] }
                ]
            },
            {
                state: 'Rajasthan',
                districts: ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer', 'Bikaner'],
                cities: [
                    { name: 'Jaipur', pincodes: ['302001', '302002', '302017'] },
                    { name: 'Jodhpur', pincodes: ['342001'] },
                    { name: 'Udaipur', pincodes: ['313001'] },
                    { name: 'Kota', pincodes: ['324001'] }
                ]
            },
            {
                state: 'Gujarat',
                districts: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar'],
                cities: [
                    { name: 'Ahmedabad', pincodes: ['380001', '380002'] },
                    { name: 'Surat', pincodes: ['395001'] },
                    { name: 'Vadodara', pincodes: ['390001'] },
                    { name: 'Rajkot', pincodes: ['360001'] }
                ]
            }
        ];

        for (const data of indiaData) {
            const state = await State.create({
                name: data.state,
                country_id: india.id,
                status: 'active'
            });

            // Seed Districts
            if (data.districts) {
                for (const distName of data.districts) {
                    await District.create({
                        name: distName,
                        state_id: state.id,
                        status: 'active'
                    });
                }
            }

            // Seed Cities and Pincodes
            for (const cityData of data.cities) {
                const cityName = typeof cityData === 'string' ? cityData : cityData.name;
                const city = await City.create({
                    name: cityName,
                    state_id: state.id,
                    status: 'active'
                });

                if (cityData.pincodes) {
                    for (const code of cityData.pincodes) {
                        await Pincode.create({
                            code: code,
                            city_id: city.id,
                            area: cityName + ' Area', // Default area
                            status: 'active'
                        });
                    }
                }
            }
        }

        // 8. Create Blood Groups
        const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
        for (const bg of bloodGroups) {
            await BloodGroup.create({ name: bg, status: 'active' });
        }

        // 9. Create Occupations
        const occupations = [
            "Management & Business",
            "CEO",
            "Manager",
            "Business Analyst",
            "Project Manager",
            "Entrepreneur",
            "Human Resources Manager",
            "Operations Manager",
            "Marketing Manager",
            "Sales Executive",
            "Accountant",
            "Information Technology",
            "Software Developer",
            "Web Developer",
            "Mobile App Developer",
            "Data Scientist",
            "Data Analyst",
            "AI Engineer",
            "Cybersecurity Specialist",
            "Database Administrator",
            "Network Engineer",
            "System Administrator",
            "Healthcare",
            "Doctor",
            "Surgeon",
            "Dentist",
            "Nurse",
            "Pharmacist",
            "Physiotherapist",
            "Psychologist",
            "Veterinarian",
            "Medical Laboratory Technician",
            "Radiologist",
            "Education",
            "Teacher",
            "Professor",
            "Lecturer",
            "Principal",
            "Tutor",
            "Librarian",
            "School Counselor",
            "Engineering",
            "Civil Engineer",
            "Mechanical Engineer",
            "Electrical Engineer",
            "Electronics Engineer",
            "Chemical Engineer",
            "Aerospace Engineer",
            "Environmental Engineer",
            "Government & Public Service",
            "Police Officer",
            "Soldier",
            "Firefighter",
            "Judge",
            "Lawyer",
            "Civil Servant",
            "Tax Officer",
            "Postal Worker",
            "Finance & Banking",
            "Banker",
            "Financial Analyst",
            "Investment Advisor",
            "Auditor",
            "Insurance Agent",
            "Stock Broker",
            "Science & Research",
            "Physicist",
            "Chemist",
            "Biologist",
            "Research Scientist",
            "Astronomer",
            "Geologist",
            "Creative & Media",
            "Graphic Designer",
            "Animator",
            "Photographer",
            "Videographer",
            "Journalist",
            "Writer",
            "Editor",
            "Actor",
            "Musician",
            "Skilled Trades",
            "Electrician",
            "Plumber",
            "Carpenter",
            "Welder",
            "Mechanic",
            "Painter",
            "Mason",
            "Transportation",
            "Driver",
            "Pilot",
            "Train Operator",
            "Sailor",
            "Delivery Executive",
            "Truck Driver",
            "Agriculture",
            "Farmer",
            "Dairy Farmer",
            "Fisherman",
            "Horticulturist",
            "Agricultural Scientist",
            "Hospitality & Tourism",
            "Chef",
            "Waiter",
            "Hotel Manager",
            "Tour Guide",
            "Travel Agent",
            "Event Planner",
            "Retail & Services",
            "Shopkeeper",
            "Cashier",
            "Customer Service Representative",
            "Receptionist",
            "Barber",
            "Beautician",
            "Tailor",
            "Sports & Fitness",
            "Athlete",
            "Coach",
            "Fitness Trainer",
            "Yoga Instructor",
            "Referee",
            "Others",
            "Homemaker",
            "Student",
            "Freelancer",
            "Consultant",
            "Social Worker",
            "Security Guard",
            "Cleaner",
            "Housekeeper",
            "Domestic Helper",
            "NGO Worker",
            "Content Creator",
            "Influencer"
        ];
        for (const occ of occupations) {
            await Occupation.create({ name: occ, status: 'active' });
        }

        // 10. Create Mediums
        const mediums = ['English', 'Hindi', 'Marathi', 'Gujarati', 'Semi-English', 'Sanskrit', 'Urdu', 'Other'];
        for (const m of mediums) {
            await Medium.create({ name: m, status: 'active' });
        }

        // 11. Create Categories
        const categories = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Minority', 'Other'];
        for (const c of categories) {
            await Category.create({ name: c, status: 'active' });
        }

        // 12. Create Castes and Sub-Castes
        const casteHierarchy = [
            {
                name: 'Brahmin',
                subCastes: ['Saraswat', 'Iyer', 'Iyengar', 'Kanyakubj']
            },
            {
                name: 'Kshatriya',
                subCastes: []
            },
            {
                name: 'Vaishya',
                subCastes: ['Baniya', 'Gupta', 'Agrawal']
            },
            {
                name: 'Shudra',
                subCastes: []
            },
            {
                name: 'Maratha',
                subCastes: ['Deshmukh', 'Patil']
            },
            {
                name: 'Jat',
                subCastes: []
            },
            {
                name: 'Yadav',
                subCastes: []
            },
            {
                name: 'Dalit',
                subCastes: []
            },
            {
                name: 'Rajput',
                subCastes: ['Chauhan', 'Rathore', 'Sisodia']
            },
            {
                name: 'Kayastha',
                subCastes: []
            },
            {
                name: 'Other',
                subCastes: []
            }
        ];

        for (const parent of casteHierarchy) {
            const parentCaste = await Caste.create({ name: parent.name, status: 'active' });
            for (const sub of parent.subCastes) {
                await Caste.create({ name: sub, parent_id: parentCaste.id, status: 'active' });
            }
        }

        // 13. Create Sessions
        const sessions = [
            { start_year: '2023', end_year: '2024', session_code: '2023-24', start_month: 'April', end_month: 'March' },
            { start_year: '2024', end_year: '2025', session_code: '2024-25', start_month: 'April', end_month: 'March' },
            { start_year: '2025', end_year: '2026', session_code: '2025-26', start_month: 'April', end_month: 'March' },
            { start_year: '2026', end_year: '2027', session_code: '2026-27', start_month: 'April', end_month: 'March' }
        ];
        for (const s of sessions) {
            await Session.create({
                ...s,
                school_id: school.id,
                status: s.session_code === '2025-26' ? 'active' : 'inactive' // Making 25-26 active by default
            });
        }

        // 14. Create Subjects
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

        // Ensure Subject model is imported at top or here.
        // Wait, I need to add import at top of file too.
        // For now, I'll assume I can require it inside here or add it at top.
        // Actually, replace_file_content works on chunks. I should add import at top first.

        for (const subj of subjects) {
            await Subject.create({
                ...subj,
                school_id: school.id,
                status: 'active'
            });
        }

        // 15. Create Default Fee Types
        const tuitionFeeType = await FeeType.create({
            name: 'Tuition Fee',
            description: 'Monthly tuition fee',
            school_id: school.id,
            status: 'active'
        });

        // 15.1 Create Fee Structure (FeeMaster) for all classes
        const session2526 = sessions.find(s => s.session_code === '2025-26');
        const dbSession = await Session.findOne({ where: { school_id: school.id, session_code: '2025-26' } });

        const allMainClasses = await Class.findAll({ where: { school_id: school.id } });
        for (const cls of allMainClasses) {
            await FeeMaster.create({
                fee_type_id: tuitionFeeType.id,
                class_id: cls.id,
                session_id: dbSession.id,
                school_id: school.id,
                amount: 1000.00
            });
        }

        // 16. Create Default Sibling Discount Rules
        const siblingRules = [
            { child_count: 1, discount_type: 'percentage', discount_value: 0 },
            { child_count: 2, discount_type: 'percentage', discount_value: 10 },
            { child_count: 3, discount_type: 'percentage', discount_value: 15 },
            { child_count: 4, discount_type: 'percentage', discount_value: 20 },
            { child_count: 5, discount_type: 'percentage', discount_value: 25 }
        ];

        for (const rule of siblingRules) {
            await SiblingDiscount.create({
                ...rule,
                school_id: school.id,
                status: 'active'
            });
        }

        // 17. Create Sample Family for Sibling Discount Testing
        const nurseryClass = allMainClasses.find(c => c.name === 'Nursery');
        const ukgClass = allMainClasses.find(c => c.name === 'UKG');
        const class1Class = allMainClasses.find(c => c.name === 'Class 1');
        // sections table has no school_id — look up section A via class_id
        const sectionA = await Section.findOne({ where: { class_id: nurseryClass.id, name: 'A' } });

        const testFamilyId = 'FAM001';
        const testStudents = [
            { name: 'John Doe', class_id: nurseryClass.id, admission_number: 'ADM001', roll_number: '1', scholar_no: 'SCH001' },
            { name: 'Jane Doe', class_id: ukgClass.id, admission_number: 'ADM002', roll_number: '2', scholar_no: 'SCH002' },
            { name: 'Jim Doe', class_id: class1Class.id, admission_number: 'ADM003', roll_number: '3', scholar_no: 'SCH003' }
        ];

        for (const s of testStudents) {
            await Student.create({
                ...s,
                family_id: testFamilyId,
                school_id: school.id,
                session_id: dbSession.id,
                section_id: sectionA.id,
                father_name: 'Robert Doe',
                status: 'active'
            });
        }

        console.log('Seed data created successfully with a sample family for sibling discounts.');
        process.exit(0);
    } catch (error) {
        console.error('Seed error:', error);
        process.exit(1);
    }
};

seedUsers();
