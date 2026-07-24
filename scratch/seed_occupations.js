const { sequelize, connectDB } = require('../src/config/database');
const Occupation = require('../src/models/Occupation');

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

const run = async () => {
    try {
        await connectDB();
        
        console.log(`Seeding ${occupations.length} occupations...`);
        let createdCount = 0;
        let existedCount = 0;
        
        for (const name of occupations) {
            const [occ, created] = await Occupation.findOrCreate({
                where: { name },
                defaults: { status: 'active' }
            });
            if (created) {
                createdCount++;
            } else {
                existedCount++;
            }
        }
        
        console.log(`Done. Created ${createdCount} new occupations. ${existedCount} already existed.`);
        process.exit(0);
    } catch (error) {
        console.error('Error seeding occupations:', error);
        process.exit(1);
    }
};

run();
