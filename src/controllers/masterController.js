const Class = require('../models/Class');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const Country = require('../models/Country');
const State = require('../models/State');
const City = require('../models/City');
const Currency = require('../models/Currency');
const BloodGroup = require('../models/BloodGroup');
const Occupation = require('../models/Occupation');
const Religion = require('../models/Religion');
const Medium = require('../models/Medium');
const Category = require('../models/Category');
const Caste = require('../models/Caste');
const House = require('../models/House');
const Session = require('../models/Session');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Student = require('../models/Student');
const School = require('../models/School');
const District = require('../models/District'); // New
const Pincode = require('../models/Pincode'); // New
const VehicleType = require('../models/VehicleType');
const { Sequelize } = require('sequelize');
const cache = require('../utils/cache');

const invalidateMasterCache = (prefix) => {
    const keys = cache.keys();
    const keysToDelete = keys.filter(key => key.startsWith(prefix));
    if (keysToDelete.length > 0) {
        cache.del(keysToDelete);
    }
};

// ============ CLASS OPERATIONS ============

exports.getAllClasses = async (req, res) => {
    try {
        const { role, school_id } = req.user;
        let where = {};

        if (role === 'teacher') {
            where = {
                school_id: school_id,
                [Sequelize.Op.or]: [
                    { class_teacher_id: req.user.id },
                    Sequelize.literal(`Class.id IN (SELECT class_id FROM sections WHERE class_teacher_id = ${req.user.id})`)
                ]
            };
        } else if (role !== 'owner' && role !== 'super_admin' && school_id) {
            // Check if this school has ANY specific classes defined (Assigned)
            const schoolSpecificCount = await Class.count({ where: { school_id } });

            if (schoolSpecificCount > 0) {
                // Strict Mode: ONLY show school specific classes
                where = { school_id };
            } else {
                // Default Mode: Show Master as fallback if no custom classes exist
                const defaultSchool = await School.findOne({ order: [['id', 'ASC']] });
                where = { school_id: defaultSchool ? defaultSchool.id : 1 };
            }
        }

        const cacheKey = `classes_${school_id || 'owner'}_${role}_${req.user.id || 'all'}`;
        const cachedData = cache.get(cacheKey);
        if (cachedData) return res.json(cachedData);

        const classes = await Class.findAll({
            where,
            attributes: {
                include: [
                    [
                        Sequelize.literal(`(
                            SELECT COUNT(*)
                            FROM students AS s
                            WHERE
                                s.class_id = Class.id
                                AND s.status = 'active'
                        )`),
                        'student_count'
                    ]
                ]
            },
            include: [{
                model: Section,
                required: false,
                where: { status: 'active' },
                attributes: ['id', 'name']
            }],
        });

        // Deduplicate classes by name is NOT needed if we are in Strict Mode (only school_id).
        // But if we are Owner (no school_id filter?), we might see dupes.
        // Actually Owner sees everything? The original code had `where` empty for owner.
        // If Owner, we should probably deduplicate or separate.
        // But for "Add Student", the user is usually School Admin.

        // Let's keep the Deduplication logic just in case, or for Owners.
        // But for School Admin in Strict Mode, it shouldn't be needed but harmless.

        const uniqueClassesMap = new Map();

        classes.forEach(cls => {
            const nameKey = (cls.name || '').toLowerCase().trim();
            if (uniqueClassesMap.has(nameKey)) {
                const existing = uniqueClassesMap.get(nameKey);
                if (existing.school_id === 1 && cls.school_id !== 1) {
                    uniqueClassesMap.set(nameKey, cls);
                }
            } else {
                uniqueClassesMap.set(nameKey, cls);
            }
        });

        const uniqueClasses = Array.from(uniqueClassesMap.values());

        // Custom Sort Function
        const priorityMap = {
            'play group': 1, 'playgroup': 1, 'pg': 1,
            'nursery': 2, 'nur': 2,
            'lkg': 3, 'l.k.g.': 3, 'l.k.g': 3,
            'ukg': 4, 'u.k.g.': 4, 'u.k.g': 4,
            'kg': 5, 'k.g.': 5, 'k.g': 5
        };

        uniqueClasses.sort((a, b) => {
            const nameA = (a.name || '').toLowerCase().trim();
            const nameB = (b.name || '').toLowerCase().trim();

            const pA = priorityMap[nameA] || 999;
            const pB = priorityMap[nameB] || 999;

            if (pA !== pB) return pA - pB;

            return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
        });

        cache.set(cacheKey, uniqueClasses);
        res.json(uniqueClasses);
    } catch (error) {
        console.error('Get classes error:', error);
        res.status(500).json({ message: 'Failed to fetch classes' });
    }
};

exports.createClass = async (req, res) => {
    try {
        const { name, school_id } = req.body;
        if (!name) return res.status(400).json({ message: 'Class name is required' });

        // Fallback to School ID 1 if not provided (Master Class)
        const classItem = await Class.create({ name, school_id: school_id || 1, status: 'active' });
        invalidateMasterCache('classes_');
        res.status(201).json({ message: 'Class created successfully', class: classItem });
    } catch (error) {
        console.error('Create class error:', error);
        res.status(500).json({ message: 'Failed to create class' });
    }
};

exports.updateClass = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status } = req.body;

        const classItem = await Class.findByPk(id);
        if (!classItem) return res.status(404).json({ message: 'Class not found' });

        await classItem.update({ name, status });
        invalidateMasterCache('classes_');
        res.json({ message: 'Class updated successfully', class: classItem });
    } catch (error) {
        console.error('Update class error:', error);
        res.status(500).json({ message: 'Failed to update class' });
    }
};

exports.deleteClass = async (req, res) => {
    try {
        const { id } = req.params;
        const classItem = await Class.findByPk(id);
        if (!classItem) return res.status(404).json({ message: 'Class not found' });

        await classItem.destroy();
        invalidateMasterCache('classes_');
        res.json({ message: 'Class deleted successfully' });
    } catch (error) {
        console.error('Delete class error:', error);
        res.status(500).json({ message: 'Failed to delete class' });
    }
};

// ============ SECTION OPERATIONS ============

exports.getAllSections = async (req, res) => {
    try {
        const { role, school_id } = req.user;
        const { class_id } = req.query; // Support filtering by class_id

        const where = {};
        if (class_id) where.class_id = class_id;

        if (role === 'teacher') {
            where[Sequelize.Op.or] = [
                { class_teacher_id: req.user.id },
                Sequelize.literal(`class_id IN (SELECT id FROM classes WHERE class_teacher_id = ${req.user.id})`)
            ];
        }

        const cacheKey = `sections_${school_id || 'owner'}_${class_id || 'all'}_${role}_${req.user.id || 'all'}`;
        const cachedSections = cache.get(cacheKey);
        if (cachedSections) return res.json(cachedSections);

        const include = [];

        // Improved filtering: Use the same mode logic as getAllClasses
        if (role !== 'owner' && role !== 'super_admin' && school_id) {
            const schoolSpecificCount = await Class.count({ where: { school_id } });
            const defaultSchool = await School.findOne({ order: [['id', 'ASC']] });
            let classWhere = schoolSpecificCount > 0 ? { school_id } : { school_id: defaultSchool ? defaultSchool.id : 1 };

            // For teachers, ensure the join includes the class they are assigned to
            if (role === 'teacher') {
                classWhere = {
                    [Sequelize.Op.or]: [
                        classWhere,
                        { class_teacher_id: req.user.id }
                    ]
                };
            }

            include.push({
                model: Class,
                where: classWhere,
                attributes: ['id', 'name']
            });
        }

        const sections = await Section.findAll({
            where,
            include,
            order: [['name', 'ASC']]
        });
        cache.set(cacheKey, sections);
        res.json(sections);
    } catch (error) {
        console.error('Get sections error:', error);
        res.status(500).json({ message: 'Failed to fetch sections' });
    }
};

exports.createSection = async (req, res) => {
    try {
        const { name, class_id } = req.body;
        if (!name) return res.status(400).json({ message: 'Section name is required' });

        const section = await Section.create({ name, class_id: class_id || null, status: 'active' });
        invalidateMasterCache('sections_');
        res.status(201).json({ message: 'Section created successfully', section });
    } catch (error) {
        console.error('Create section error:', error);
        res.status(500).json({ message: 'Failed to create section' });
    }
};

exports.updateSection = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status, class_id } = req.body;

        const section = await Section.findByPk(id);
        if (!section) return res.status(404).json({ message: 'Section not found' });

        await section.update({ name, status, class_id });
        invalidateMasterCache('sections_');
        res.json({ message: 'Section updated successfully', section });
    } catch (error) {
        console.error('Update section error:', error);
        res.status(500).json({ message: 'Failed to update section' });
    }
};

exports.deleteSection = async (req, res) => {
    try {
        const { id } = req.params;
        const section = await Section.findByPk(id);
        if (!section) return res.status(404).json({ message: 'Section not found' });

        await section.destroy();
        invalidateMasterCache('sections_');
        res.json({ message: 'Section deleted successfully' });
    } catch (error) {
        console.error('Delete section error:', error);
        res.status(500).json({ message: 'Failed to delete section' });
    }
};

// ============ COUNTRY OPERATIONS ============

exports.getAllCountries = async (req, res) => {
    try {
        const countries = await Country.findAll({ order: [['name', 'ASC']] });
        res.json(countries);
    } catch (error) {
        console.error('Get countries error:', error);
        res.status(500).json({ message: 'Failed to fetch countries' });
    }
};

exports.createCountry = async (req, res) => {
    try {
        const { name, code } = req.body;
        if (!name) return res.status(400).json({ message: 'Country name is required' });

        const country = await Country.create({ name, code, status: 'active' });
        res.status(201).json({ message: 'Country created successfully', country });
    } catch (error) {
        console.error('Create country error:', error);
        res.status(500).json({ message: 'Failed to create country' });
    }
};

exports.updateCountry = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, code, status } = req.body;

        const country = await Country.findByPk(id);
        if (!country) return res.status(404).json({ message: 'Country not found' });

        await country.update({ name, code, status });
        res.json({ message: 'Country updated successfully', country });
    } catch (error) {
        console.error('Update country error:', error);
        res.status(500).json({ message: 'Failed to update country' });
    }
};

exports.deleteCountry = async (req, res) => {
    try {
        const { id } = req.params;
        const country = await Country.findByPk(id);
        if (!country) return res.status(404).json({ message: 'Country not found' });

        await country.destroy();
        res.json({ message: 'Country deleted successfully' });
    } catch (error) {
        console.error('Delete country error:', error);
        res.status(500).json({ message: 'Failed to delete country' });
    }
};

// ============ STATE OPERATIONS ============

exports.getAllStates = async (req, res) => {
    try {
        const { country_id } = req.query;
        const where = {};
        if (country_id) where.country_id = country_id;

        const states = await State.findAll({
            where,
            order: [['name', 'ASC']]
        });
        res.json(states);
    } catch (error) {
        console.error('Get states error:', error);
        res.status(500).json({ message: 'Failed to fetch states' });
    }
};

exports.createState = async (req, res) => {
    try {
        const { name, country_id } = req.body;
        if (!name) return res.status(400).json({ message: 'State name is required' });

        const state = await State.create({ name, country_id: country_id || null, status: 'active' });
        res.status(201).json({ message: 'State created successfully', state });
    } catch (error) {
        console.error('Create state error:', error);
        res.status(500).json({ message: 'Failed to create state' });
    }
};

exports.updateState = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, country_id, status } = req.body;

        const state = await State.findByPk(id);
        if (!state) return res.status(404).json({ message: 'State not found' });

        await state.update({ name, country_id, status });
        res.json({ message: 'State updated successfully', state });
    } catch (error) {
        console.error('Update state error:', error);
        res.status(500).json({ message: 'Failed to update state' });
    }
};

exports.deleteState = async (req, res) => {
    try {
        const { id } = req.params;
        const state = await State.findByPk(id);
        if (!state) return res.status(404).json({ message: 'State not found' });

        await state.destroy();
        res.json({ message: 'State deleted successfully' });
    } catch (error) {
        console.error('Delete state error:', error);
        res.status(500).json({ message: 'Failed to delete state' });
    }
};

// ============ CITY OPERATIONS ============

exports.getAllCities = async (req, res) => {
    try {
        const { state_id, district_id } = req.query;
        const where = {};
        if (state_id) where.state_id = state_id;
        if (district_id) where.district_id = district_id;

        const cities = await City.findAll({
            where,
            order: [['name', 'ASC']]
        });
        res.json(cities);
    } catch (error) {
        console.error('Get cities error:', error);
        res.status(500).json({ message: 'Failed to fetch cities' });
    }
};

exports.createCity = async (req, res) => {
    try {
        const { name, state_id, district_id } = req.body;
        if (!name) return res.status(400).json({ message: 'City name is required' });

        const city = await City.create({ name, state_id, district_id, status: 'active' });
        res.status(201).json({ message: 'City created successfully', city });
    } catch (error) {
        console.error('Create city error:', error);
        res.status(500).json({ message: 'Failed to create city' });
    }
};

exports.updateCity = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, state_id, district_id, status } = req.body;

        const city = await City.findByPk(id);
        if (!city) return res.status(404).json({ message: 'City not found' });

        await city.update({ name, state_id, district_id, status });
        res.json({ message: 'City updated successfully', city });
    } catch (error) {
        console.error('Update city error:', error);
        res.status(500).json({ message: 'Failed to update city' });
    }
};

exports.deleteCity = async (req, res) => {
    try {
        const { id } = req.params;
        const city = await City.findByPk(id);
        if (!city) return res.status(404).json({ message: 'City not found' });

        await city.destroy();
        res.json({ message: 'City deleted successfully' });
    } catch (error) {
        console.error('Delete city error:', error);
        res.status(500).json({ message: 'Failed to delete city' });
    }
};

// ============ DISTRICT OPERATIONS ============

exports.getAllDistricts = async (req, res) => {
    try {
        const { state_id } = req.query;
        const where = {};
        if (state_id) where.state_id = state_id;

        const districts = await District.findAll({
            where,
            order: [['name', 'ASC']]
        });
        res.json(districts);
    } catch (error) {
        console.error('Get districts error:', error);
        res.status(500).json({ message: 'Failed to fetch districts' });
    }
};

exports.createDistrict = async (req, res) => {
    try {
        const { name, state_id } = req.body;
        if (!name) return res.status(400).json({ message: 'District name is required' });

        const district = await District.create({ name, state_id: state_id || null, status: 'active' });
        res.status(201).json({ message: 'District created successfully', district });
    } catch (error) {
        console.error('Create district error:', error);
        res.status(500).json({ message: 'Failed to create district' });
    }
};

exports.updateDistrict = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, state_id, status } = req.body;

        const district = await District.findByPk(id);
        if (!district) return res.status(404).json({ message: 'District not found' });

        await district.update({ name, state_id, status });
        res.json({ message: 'District updated successfully', district });
    } catch (error) {
        console.error('Update district error:', error);
        res.status(500).json({ message: 'Failed to update district' });
    }
};

exports.deleteDistrict = async (req, res) => {
    try {
        const { id } = req.params;
        const district = await District.findByPk(id);
        if (!district) return res.status(404).json({ message: 'District not found' });

        await district.destroy();
        res.json({ message: 'District deleted successfully' });
    } catch (error) {
        console.error('Delete district error:', error);
        res.status(500).json({ message: 'Failed to delete district' });
    }
};

// ============ PINCODE OPERATIONS ============

exports.getAllPincodes = async (req, res) => {
    try {
        const { city_id, district_id } = req.query;
        const where = {};
        if (city_id) where.city_id = city_id;
        if (district_id) where.district_id = district_id;

        const pincodes = await Pincode.findAll({
            where,
            order: [['code', 'ASC']]
        });
        res.json(pincodes);
    } catch (error) {
        console.error('Get pincodes error:', error);
        res.status(500).json({ message: 'Failed to fetch pincodes' });
    }
};

exports.createPincode = async (req, res) => {
    try {
        const { code, city_id, district_id, area } = req.body;
        if (!code) return res.status(400).json({ message: 'Pincode is required' });

        const pincode = await Pincode.create({ code, city_id, district_id, area, status: 'active' });
        res.status(201).json({ message: 'Pincode created successfully', pincode });
    } catch (error) {
        console.error('Create pincode error:', error);
        res.status(500).json({ message: 'Failed to create pincode' });
    }
};

exports.updatePincode = async (req, res) => {
    try {
        const { id } = req.params;
        const { code, city_id, district_id, area, status } = req.body;

        const pincode = await Pincode.findByPk(id);
        if (!pincode) return res.status(404).json({ message: 'Pincode not found' });

        await pincode.update({ code, city_id, district_id, area, status });
        res.json({ message: 'Pincode updated successfully', pincode });
    } catch (error) {
        console.error('Update pincode error:', error);
        res.status(500).json({ message: 'Failed to update pincode' });
    }
};

exports.deletePincode = async (req, res) => {
    try {
        const { id } = req.params;
        const pincode = await Pincode.findByPk(id);
        if (!pincode) return res.status(404).json({ message: 'Pincode not found' });

        await pincode.destroy();
        res.json({ message: 'Pincode deleted successfully' });
    } catch (error) {
        console.error('Delete pincode error:', error);
        res.status(500).json({ message: 'Failed to delete pincode' });
    }
};

// ============ CURRENCY OPERATIONS ============

exports.getAllCurrencies = async (req, res) => {
    try {
        const currencies = await Currency.findAll({ order: [['name', 'ASC']] });
        res.json(currencies);
    } catch (error) {
        console.error('Get currencies error:', error);
        res.status(500).json({ message: 'Failed to fetch currencies' });
    }
};

exports.createCurrency = async (req, res) => {
    try {
        const { name, code, symbol } = req.body;
        if (!name || !code) return res.status(400).json({ message: 'Currency name and code are required' });

        const currency = await Currency.create({ name, code, symbol, status: 'active' });
        res.status(201).json({ message: 'Currency created successfully', currency });
    } catch (error) {
        console.error('Create currency error:', error);
        res.status(500).json({ message: 'Failed to create currency' });
    }
};

exports.updateCurrency = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, code, symbol, status } = req.body;

        const currency = await Currency.findByPk(id);
        if (!currency) return res.status(404).json({ message: 'Currency not found' });

        await currency.update({ name, code, symbol, status });
        res.json({ message: 'Currency updated successfully', currency });
    } catch (error) {
        console.error('Update currency error:', error);
        res.status(500).json({ message: 'Failed to update currency' });
    }
};

exports.deleteCurrency = async (req, res) => {
    try {
        const { id } = req.params;
        const currency = await Currency.findByPk(id);
        if (!currency) return res.status(404).json({ message: 'Currency not found' });

        await currency.destroy();
        res.json({ message: 'Currency deleted successfully' });
    } catch (error) {
        console.error('Delete currency error:', error);
        res.status(500).json({ message: 'Failed to delete currency' });
    }
};

// ============ BLOOD GROUP OPERATIONS ============

exports.getAllBloodGroups = async (req, res) => {
    try {
        const bloodGroups = await BloodGroup.findAll({ order: [['name', 'ASC']] });
        res.json(bloodGroups);
    } catch (error) {
        console.error('Get blood groups error:', error);
        res.status(500).json({ message: 'Failed to fetch blood groups' });
    }
};

exports.createBloodGroup = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ message: 'Blood Group name is required' });

        const bloodGroup = await BloodGroup.create({ name, status: 'active' });
        res.status(201).json({ message: 'Blood Group created successfully', bloodGroup });
    } catch (error) {
        console.error('Create blood group error:', error);
        res.status(500).json({ message: 'Failed to create blood group', error: error.message });
    }
};

exports.updateBloodGroup = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status } = req.body;

        const bloodGroup = await BloodGroup.findByPk(id);
        if (!bloodGroup) return res.status(404).json({ message: 'Blood Group not found' });

        await bloodGroup.update({ name, status });
        res.json({ message: 'Blood Group updated successfully', bloodGroup });
    } catch (error) {
        console.error('Update blood group error:', error);
        res.status(500).json({ message: 'Failed to update blood group' });
    }
};

exports.deleteBloodGroup = async (req, res) => {
    try {
        const { id } = req.params;
        const bloodGroup = await BloodGroup.findByPk(id);
        if (!bloodGroup) return res.status(404).json({ message: 'Blood Group not found' });

        await bloodGroup.destroy();
        res.json({ message: 'Blood Group deleted successfully' });
    } catch (error) {
        console.error('Delete blood group error:', error);
        res.status(500).json({ message: 'Failed to delete blood group' });
    }
};
// ============ OCCUPATION OPERATIONS ============

exports.getAllOccupations = async (req, res) => {
    try {
        const occupations = await Occupation.findAll({ order: [['name', 'ASC']] });
        res.json(occupations);
    } catch (error) {
        console.error('Get occupations error:', error);
        res.status(500).json({ message: 'Failed to fetch occupations' });
    }
};

exports.createOccupation = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ message: 'Occupation name is required' });

        const occupation = await Occupation.create({ name, status: 'active' });
        res.status(201).json({ message: 'Occupation created successfully', occupation });
    } catch (error) {
        console.error('Create occupation error:', error);
        res.status(500).json({ message: 'Failed to create occupation', error: error.message });
    }
};

exports.updateOccupation = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status } = req.body;

        const occupation = await Occupation.findByPk(id);
        if (!occupation) return res.status(404).json({ message: 'Occupation not found' });

        await occupation.update({ name, status });
        res.json({ message: 'Occupation updated successfully', occupation });
    } catch (error) {
        console.error('Update occupation error:', error);
        res.status(500).json({ message: 'Failed to update occupation' });
    }
};

exports.deleteOccupation = async (req, res) => {
    try {
        const { id } = req.params;
        const occupation = await Occupation.findByPk(id);
        if (!occupation) return res.status(404).json({ message: 'Occupation not found' });

        await occupation.destroy();
        res.json({ message: 'Occupation deleted successfully' });
    } catch (error) {
        console.error('Delete occupation error:', error);
        res.status(500).json({ message: 'Failed to delete occupation' });
    }
};

// ============ RELIGION OPERATIONS ============

exports.getAllReligions = async (req, res) => {
    try {
        const religions = await Religion.findAll({ order: [['name', 'ASC']] });
        res.json(religions);
    } catch (error) {
        console.error('Get religions error:', error);
        res.status(500).json({ message: 'Failed to fetch religions' });
    }
};

exports.createReligion = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ message: 'Religion name is required' });

        const religion = await Religion.create({ name, status: 'active' });
        res.status(201).json({ message: 'Religion created successfully', religion });
    } catch (error) {
        console.error('Create religion error:', error);
        res.status(500).json({ message: 'Failed to create religion', error: error.message });
    }
};

exports.updateReligion = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status } = req.body;

        const religion = await Religion.findByPk(id);
        if (!religion) return res.status(404).json({ message: 'Religion not found' });

        await religion.update({ name, status });
        res.json({ message: 'Religion updated successfully', religion });
    } catch (error) {
        console.error('Update religion error:', error);
        res.status(500).json({ message: 'Failed to update religion' });
    }
};

exports.deleteReligion = async (req, res) => {
    try {
        const { id } = req.params;
        const religion = await Religion.findByPk(id);
        if (!religion) return res.status(404).json({ message: 'Religion not found' });

        await religion.destroy();
        res.json({ message: 'Religion deleted successfully' });
    } catch (error) {
        console.error('Delete religion error:', error);
        res.status(500).json({ message: 'Failed to delete religion' });
    }
};

// ============ MEDIUM OPERATIONS ============

exports.getAllMediums = async (req, res) => {
    try {
        const mediums = await Medium.findAll({ order: [['name', 'ASC']] });
        res.json(mediums);
    } catch (error) {
        console.error('Get mediums error:', error);
        res.status(500).json({ message: 'Failed to fetch mediums' });
    }
};

exports.createMedium = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ message: 'Medium name is required' });

        const medium = await Medium.create({ name, status: 'active' });
        res.status(201).json({ message: 'Medium created successfully', medium });
    } catch (error) {
        console.error('Create medium error:', error);
        res.status(500).json({ message: 'Failed to create medium', error: error.message });
    }
};

exports.updateMedium = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status } = req.body;

        const medium = await Medium.findByPk(id);
        if (!medium) return res.status(404).json({ message: 'Medium not found' });

        await medium.update({ name, status });
        res.json({ message: 'Medium updated successfully', medium });
    } catch (error) {
        console.error('Update medium error:', error);
        res.status(500).json({ message: 'Failed to update medium' });
    }
};

exports.deleteMedium = async (req, res) => {
    try {
        const { id } = req.params;
        const medium = await Medium.findByPk(id);
        if (!medium) return res.status(404).json({ message: 'Medium not found' });

        await medium.destroy();
        res.json({ message: 'Medium deleted successfully' });
    } catch (error) {
        console.error('Delete medium error:', error);
        res.status(500).json({ message: 'Failed to delete medium' });
    }
};

// ============ CATEGORY OPERATIONS ============

exports.getAllCategories = async (req, res) => {
    try {
        const categories = await Category.findAll({ order: [['name', 'ASC']] });
        res.json(categories);
    } catch (error) {
        console.error('Get categories error:', error);
        res.status(500).json({ message: 'Failed to fetch categories' });
    }
};

exports.createCategory = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ message: 'Category name is required' });

        const category = await Category.create({ name, status: 'active' });
        res.status(201).json({ message: 'Category created successfully', category });
    } catch (error) {
        console.error('Create category error:', error);
        res.status(500).json({ message: 'Failed to create category', error: error.message });
    }
};

exports.updateCategory = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status } = req.body;

        const category = await Category.findByPk(id);
        if (!category) return res.status(404).json({ message: 'Category not found' });

        await category.update({ name, status });
        res.json({ message: 'Category updated successfully', category });
    } catch (error) {
        console.error('Update category error:', error);
        res.status(500).json({ message: 'Failed to update category' });
    }
};

exports.deleteCategory = async (req, res) => {
    try {
        const { id } = req.params;
        const category = await Category.findByPk(id);
        if (!category) return res.status(404).json({ message: 'Category not found' });

        await category.destroy();
        res.json({ message: 'Category deleted successfully' });
    } catch (error) {
        console.error('Delete category error:', error);
        res.status(500).json({ message: 'Failed to delete category' });
    }
};



// ============ CASTE OPERATIONS ============

exports.getAllCastes = async (req, res) => {
    try {
        const castes = await Caste.findAll({
            order: [['name', 'ASC']],
            include: [{
                model: Caste,
                as: 'parent',
                attributes: ['id', 'name']
            }]
        });
        res.json(castes);
    } catch (error) {
        console.error('Get castes error:', error);
        res.status(500).json({ message: 'Failed to fetch castes' });
    }
};

exports.createCaste = async (req, res) => {
    try {
        const { name, parent_id } = req.body;
        if (!name) return res.status(400).json({ message: 'Caste name is required' });

        const caste = await Caste.create({ name, parent_id: parent_id || null, status: 'active' });
        res.status(201).json({ message: 'Caste created successfully', caste });
    } catch (error) {
        console.error('Create caste error:', error);
        res.status(500).json({ message: 'Failed to create caste', error: error.message });
    }
};

exports.updateCaste = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status, parent_id } = req.body;

        const caste = await Caste.findByPk(id);
        if (!caste) return res.status(404).json({ message: 'Caste not found' });

        await caste.update({ name, status, parent_id });
        res.json({ message: 'Caste updated successfully', caste });
    } catch (error) {
        console.error('Update caste error:', error);
        res.status(500).json({ message: 'Failed to update caste' });
    }
};

exports.deleteCaste = async (req, res) => {
    try {
        const { id } = req.params;
        const caste = await Caste.findByPk(id);
        if (!caste) return res.status(404).json({ message: 'Caste not found' });

        await caste.destroy();
        res.json({ message: 'Caste deleted successfully' });
    } catch (error) {
        console.error('Delete caste error:', error);
        res.status(500).json({ message: 'Failed to delete caste' });
    }
};


// ============ HOUSE OPERATIONS ============

exports.getAllHouses = async (req, res) => {
    try {
        const houses = await House.findAll({ order: [['name', 'ASC']] });
        res.json(houses);
    } catch (error) {
        console.error('Get houses error:', error);
        res.status(500).json({ message: 'Failed to fetch houses' });
    }
};

exports.createHouse = async (req, res) => {
    try {
        const { name, color, school_id, dress } = req.body;
        if (!name) return res.status(400).json({ message: 'House name is required' });

        let targetSchoolId = school_id || req.user.school_id || 1;
        const schoolExists = await School.findByPk(targetSchoolId);
        if (!schoolExists) {
            const defaultSchool = await School.findOne({ order: [['id', 'ASC']] });
            if (defaultSchool) {
                targetSchoolId = defaultSchool.id;
            } else {
                return res.status(400).json({ message: 'Failed to create house: No school exists in the system.' });
            }
        }

        const house = await House.create({
            name,
            color,
            dress,
            school_id: targetSchoolId,
            status: 'active'
        });
        res.status(201).json({ message: 'House created successfully', house });
    } catch (error) {
        console.error('Create house error:', error);
        res.status(500).json({ message: 'Failed to create house', error: error.message });
    }
};

exports.updateHouse = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, color, status, dress } = req.body;

        const house = await House.findByPk(id);
        if (!house) return res.status(404).json({ message: 'House not found' });

        await house.update({ name, color, status, dress });
        res.json({ message: 'House updated successfully', house });
    } catch (error) {
        console.error('Update house error:', error);
        res.status(500).json({ message: 'Failed to update house' });
    }
};

exports.deleteHouse = async (req, res) => {
    try {
        const { id } = req.params;
        const house = await House.findByPk(id);
        if (!house) return res.status(404).json({ message: 'House not found' });

        await house.destroy();
        res.json({ message: 'House deleted successfully' });
    } catch (error) {
        console.error('Delete house error:', error);
        res.status(500).json({ message: 'Failed to delete house' });
    }
};

// ============ SESSION OPERATIONS ============

exports.getAllSessions = async (req, res) => {
    try {
        const { school_id } = req.query;
        const userSchoolId = req.user.school_id;
        const targetSchoolId = school_id || userSchoolId;

        let where = {};
        if (targetSchoolId) {
            // Check if the school has any sessions of its own
            const count = await Session.count({ where: { school_id: targetSchoolId } });
            if (count === 0) {
                // Clone the default academic sessions from the first school in the database
                const defaultSchool = await School.findOne({ order: [['id', 'ASC']] });
                if (defaultSchool && targetSchoolId !== defaultSchool.id) {
                    const defaultSessions = await Session.findAll({ where: { school_id: defaultSchool.id } });
                    if (defaultSessions.length > 0) {
                        const clonePromises = defaultSessions.map(ds => {
                            return Session.create({
                                start_year: ds.start_year,
                                end_year: ds.end_year,
                                session_code: ds.session_code,
                                start_month: ds.start_month,
                                end_month: ds.end_month,
                                status: ds.status,
                                school_id: targetSchoolId
                            });
                        });
                        await Promise.all(clonePromises);
                    }
                }
            }
            where = { school_id: targetSchoolId };
        }

        const cacheKey = `sessions_${targetSchoolId || 'all'}`;
        const cachedData = cache.get(cacheKey);
        if (cachedData) return res.json(cachedData);

        const sessions = await Session.findAll({ 
            where,
            order: [['start_year', 'DESC']] 
        });
        cache.set(cacheKey, sessions);
        res.json(sessions);
    } catch (error) {
        console.error('Get sessions error:', error);
        res.status(500).json({ message: 'Failed to fetch sessions' });
    }
};

exports.createSession = async (req, res) => {
    try {
        const { start_year, end_year, session_code, start_month, end_month, school_id } = req.body;
        if (!start_year || !end_year || !session_code) {
            return res.status(400).json({ message: 'Start year, end year, and session code are required' });
        }

        let targetSchoolId = school_id || req.user.school_id || 1;
        const schoolExists = await School.findByPk(targetSchoolId);
        if (!schoolExists) {
            const defaultSchool = await School.findOne({ order: [['id', 'ASC']] });
            if (defaultSchool) {
                targetSchoolId = defaultSchool.id;
            } else {
                return res.status(400).json({ message: 'Failed to create session: No school exists in the system.' });
            }
        }

        const session = await Session.create({
            start_year,
            end_year,
            session_code,
            start_month,
            end_month,
            school_id: targetSchoolId,
            status: 'active'
        });
        invalidateMasterCache('sessions_');
        res.status(201).json({ message: 'Session created successfully', session });
    } catch (error) {
        console.error('Create session error:', error);
        res.status(500).json({ message: 'Failed to create session', error: error.message });
    }
};

exports.updateSession = async (req, res) => {
    try {
        const { id } = req.params;
        const { start_year, end_year, session_code, start_month, end_month, status } = req.body;

        const session = await Session.findByPk(id);
        if (!session) return res.status(404).json({ message: 'Session not found' });

        // Authorization check for school_admin
        if (req.user.role === 'school_admin' && session.school_id !== req.user.school_id) {
            return res.status(403).json({ message: 'Unauthorized: You can only update sessions for your own school' });
        }

        // If status is being updated to active, deactivate all other sessions for this school
        if (status === 'active') {
            await Session.update({ status: 'inactive' }, { where: { school_id: session.school_id } });
            
            // Invalidate dashboard and student stats caches for this school to reflect new active session
            const cacheKeys = cache.keys();
            const keysToDelete = cacheKeys.filter(key => 
                key.startsWith(`dashboard_school_${session.school_id}`) || 
                key.startsWith('dashboard_student_') ||
                key.startsWith('dashboard_teacher_')
            );
            if (keysToDelete.length > 0) {
                cache.del(keysToDelete);
            }
        }

        const updateData = {};
        if (start_year !== undefined) updateData.start_year = start_year;
        if (end_year !== undefined) updateData.end_year = end_year;
        if (session_code !== undefined) updateData.session_code = session_code;
        if (start_month !== undefined) updateData.start_month = start_month;
        if (end_month !== undefined) updateData.end_month = end_month;
        if (status !== undefined) updateData.status = status;

        await session.update(updateData);
        invalidateMasterCache('sessions_');
        res.json({ message: 'Session updated successfully', session });
    } catch (error) {
        console.error('Update session error:', error);
        res.status(500).json({ message: 'Failed to update session' });
    }
};

// ============ SUBSCRIPTION PLAN OPERATIONS ============

exports.getAllSubscriptionPlans = async (req, res) => {
    try {
        const plans = await SubscriptionPlan.findAll({ order: [['price', 'ASC']] });
        res.json(plans);
    } catch (error) {
        console.error('Get subscription plans error:', error);
        res.status(500).json({ message: 'Failed to fetch subscription plans' });
    }
};

exports.createSubscriptionPlan = async (req, res) => {
    try {
        const { name, price, duration_months, description, status } = req.body;
        console.log('Creating subscription plan:', { name, price, duration_months });

        if (!name || price === undefined || price === '' || !duration_months) {
            return res.status(400).json({ message: 'Name, price, and duration are required' });
        }

        const plan = await SubscriptionPlan.create({
            name,
            price: parseFloat(price),
            duration_months: parseInt(duration_months),
            description,
            status: status || 'active'
        });

        console.log('Subscription plan created:', plan.id);
        res.status(201).json({ message: 'Subscription plan created successfully', plan });
    } catch (error) {
        console.error('Create subscription plan error:', error);
        res.status(500).json({
            message: 'Failed to create subscription plan',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};



exports.updateSubscriptionPlan = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, price, duration_months, description, status } = req.body;

        const plan = await SubscriptionPlan.findByPk(id);
        if (!plan) return res.status(404).json({ message: 'Subscription plan not found' });

        await plan.update({ name, price, duration_months, description, status });
        res.json({ message: 'Subscription plan updated successfully', plan });
    } catch (error) {
        console.error('Update subscription plan error:', error);
        res.status(500).json({ message: 'Failed to update subscription plan' });
    }
};

exports.deleteSubscriptionPlan = async (req, res) => {
    try {
        const { id } = req.params;
        const plan = await SubscriptionPlan.findByPk(id);
        if (!plan) return res.status(404).json({ message: 'Subscription plan not found' });

        await plan.destroy();
        res.json({ message: 'Subscription plan deleted successfully' });
    } catch (error) {
        console.error('Delete subscription plan error:', error);
        res.status(500).json({ message: 'Failed to delete subscription plan' });
    }
};


exports.deleteSession = async (req, res) => {
    try {
        const { id } = req.params;
        const session = await Session.findByPk(id);
        if (!session) return res.status(404).json({ message: 'Session not found' });

        await session.destroy();
        invalidateMasterCache('sessions_');
        res.json({ message: 'Session deleted successfully' });
    } catch (error) {
        console.error('Delete session error:', error);
        res.status(500).json({ message: 'Failed to delete session' });
    }
};

// ============ SUBJECT OPERATIONS ============

exports.getAllSubjects = async (req, res) => {
    try {
        const { role, school_id } = req.user;
        let where = {};

        if (role !== 'owner' && role !== 'super_admin' && school_id) {
            // Check count of specific subjects
            const schoolSpecificCount = await Subject.count({ where: { school_id } });

            if (schoolSpecificCount > 0) {
                where = { school_id };
            } else {
                const defaultSchool = await School.findOne({ order: [['id', 'ASC']] });
                where = { school_id: defaultSchool ? defaultSchool.id : 1 };
            }
        }

        const subjects = await Subject.findAll({
            where,
            order: [['name', 'ASC']]
        });

        const uniqueSubjectsMap = new Map();

        subjects.forEach(sub => {
            const nameKey = (sub.name || '').toLowerCase().trim();
            if (uniqueSubjectsMap.has(nameKey)) {
                const existing = uniqueSubjectsMap.get(nameKey);
                if (existing.school_id === 1 && sub.school_id !== 1) {
                    uniqueSubjectsMap.set(nameKey, sub);
                }
            } else {
                uniqueSubjectsMap.set(nameKey, sub);
            }
        });

        const uniqueSubjects = Array.from(uniqueSubjectsMap.values());
        uniqueSubjects.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

        res.json(uniqueSubjects);
    } catch (error) {
        console.error('Get subjects error:', error);
        res.status(500).json({ message: 'Failed to fetch subjects' });
    }
};

exports.createSubject = async (req, res) => {
    try {
        const { name, code, type, school_id } = req.body;
        if (!name) return res.status(400).json({ message: 'Subject name is required' });

        let targetSchoolId = school_id || req.user.school_id || 1;
        const schoolExists = await School.findByPk(targetSchoolId);
        if (!schoolExists) {
            const defaultSchool = await School.findOne({ order: [['id', 'ASC']] });
            if (defaultSchool) {
                targetSchoolId = defaultSchool.id;
            } else {
                return res.status(400).json({ message: 'Failed to create subject: No school exists in the system.' });
            }
        }

        const subject = await Subject.create({
            name,
            code,
            type,
            school_id: targetSchoolId,
            status: 'active'
        });
        res.status(201).json({ message: 'Subject created successfully', subject });
    } catch (error) {
        console.error('Create subject error:', error);
        res.status(500).json({ message: 'Failed to create subject', error: error.message });
    }
};

exports.updateSubject = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, code, type, status } = req.body;

        const subject = await Subject.findByPk(id);
        if (!subject) return res.status(404).json({ message: 'Subject not found' });

        await subject.update({ name, code, type, status });
        res.json({ message: 'Subject updated successfully', subject });
    } catch (error) {
        console.error('Update subject error:', error);
        res.status(500).json({ message: 'Failed to update subject' });
    }
};

exports.deleteSubject = async (req, res) => {
    try {
        const { id } = req.params;
        const subject = await Subject.findByPk(id);
        if (!subject) return res.status(404).json({ message: 'Subject not found' });

        await subject.destroy();
        res.json({ message: 'Subject deleted successfully' });
    } catch (error) {
        console.error('Delete subject error:', error);
        res.status(500).json({ message: 'Failed to delete subject' });
    }
};

// ============ DISTRICT OPERATIONS ============

exports.getAllDistricts = async (req, res) => {
    try {
        const { state_id } = req.query;
        const where = {};
        if (state_id) where.state_id = state_id;

        const districts = await District.findAll({
            where,
            order: [['name', 'ASC']]
        });
        res.json(districts);
    } catch (error) {
        console.error('Get districts error:', error);
        res.status(500).json({ message: 'Failed to fetch districts' });
    }
};

exports.createDistrict = async (req, res) => {
    try {
        const { name, state_id } = req.body;
        if (!name) return res.status(400).json({ message: 'District name is required' });

        const district = await District.create({ name, state_id: state_id || null, status: 'active' });
        res.status(201).json({ message: 'District created successfully', district });
    } catch (error) {
        console.error('Create district error:', error);
        res.status(500).json({ message: 'Failed to create district' });
    }
};

exports.updateDistrict = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, state_id, status } = req.body;

        const district = await District.findByPk(id);
        if (!district) return res.status(404).json({ message: 'District not found' });

        await district.update({ name, state_id, status });
        res.json({ message: 'District updated successfully', district });
    } catch (error) {
        console.error('Update district error:', error);
        res.status(500).json({ message: 'Failed to update district' });
    }
};

exports.deleteDistrict = async (req, res) => {
    try {
        const { id } = req.params;
        const district = await District.findByPk(id);
        if (!district) return res.status(404).json({ message: 'District not found' });

        await district.destroy();
        res.json({ message: 'District deleted successfully' });
    } catch (error) {
        console.error('Delete district error:', error);
        res.status(500).json({ message: 'Failed to delete district' });
    }
};

// ============ PINCODE OPERATIONS ============

exports.getAllPincodes = async (req, res) => {
    try {
        const { city_id, district_id } = req.query;
        const where = {};
        if (city_id) where.city_id = city_id;
        if (district_id) where.district_id = district_id;

        const pincodes = await Pincode.findAll({
            where,
            order: [['code', 'ASC']]
        });
        res.json(pincodes);
    } catch (error) {
        console.error('Get pincodes error:', error);
        res.status(500).json({ message: 'Failed to fetch pincodes' });
    }
};

exports.createPincode = async (req, res) => {
    try {
        const { code, city_id, district_id, area } = req.body;
        if (!code) return res.status(400).json({ message: 'Pin code is required' });

        const pincode = await Pincode.create({ 
            code, 
            city_id: city_id || null, 
            district_id: district_id || null,
            area, 
            status: 'active' 
        });
        res.status(201).json({ message: 'Pincode created successfully', pincode });
    } catch (error) {
        console.error('Create pincode error:', error);
        res.status(500).json({ message: 'Failed to create pincode', error: error.message });
    }
};

exports.updatePincode = async (req, res) => {
    try {
        const { id } = req.params;
        const { code, city_id, district_id, area, status } = req.body;

        const pincode = await Pincode.findByPk(id);
        if (!pincode) return res.status(404).json({ message: 'Pincode not found' });

        await pincode.update({ code, city_id, district_id, area, status });
        res.json({ message: 'Pincode updated successfully', pincode });
    } catch (error) {
        console.error('Update pincode error:', error);
        res.status(500).json({ message: 'Failed to update pincode' });
    }
};

exports.deletePincode = async (req, res) => {
    try {
        const { id } = req.params;
        const pincode = await Pincode.findByPk(id);
        if (!pincode) return res.status(404).json({ message: 'Pincode not found' });

        await pincode.destroy();
        res.json({ message: 'Pincode deleted successfully' });
    } catch (error) {
        console.error('Delete pincode error:', error);
        res.status(500).json({ message: 'Failed to delete pincode' });
    }
};

// ============ SYSTEM SETTINGS ============
const fs = require('fs');
const SETTINGS_FILE = require('path').join(__dirname, '../../system_settings.json');

const DEFAULT_SETTINGS = {
    universal_code_format: 'UC-{SCHOOL_ID}-{YEAR}-{SEQ}',
    admission_no_format: 'ADM-{YEAR}-{SEQ}',
    scholar_no_format: 'SCH-{YEAR}-{SEQ}',
    updatedAt: null
};

const loadSettings = () => {
    try {
        if (fs.existsSync(SETTINGS_FILE)) {
            return { ...DEFAULT_SETTINGS, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) };
        }
    } catch (e) { /* ignore read errors */ }
    return { ...DEFAULT_SETTINGS };
};

exports.getSystemSettings = async (req, res) => {
    try {
        res.json(loadSettings());
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch system settings' });
    }
};

exports.updateSystemSettings = async (req, res) => {
    try {
        const current = loadSettings();
        const updated = { ...current, ...req.body, updatedAt: new Date().toISOString() };
        fs.writeFileSync(SETTINGS_FILE, JSON.stringify(updated, null, 2));
        res.json({ message: 'System settings updated successfully', settings: updated });
    } catch (error) {
        console.error('Update system settings error:', error);
        res.status(500).json({ message: 'Failed to update system settings' });
    }
};

// ============ VEHICLE TYPE OPERATIONS ============

exports.getAllVehicleTypes = async (req, res) => {
    try {
        const vehicleTypes = await VehicleType.findAll({ order: [['name', 'ASC']] });
        res.json(vehicleTypes);
    } catch (error) {
        console.error('Get vehicle types error:', error);
        res.status(500).json({ message: 'Failed to fetch vehicle types', error: error.message });
    }
};

exports.createVehicleType = async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ message: 'Vehicle Type name is required' });

        const vehicleType = await VehicleType.create({ name, status: 'active' });
        res.status(201).json({ message: 'Vehicle Type created successfully', vehicleType });
    } catch (error) {
        console.error('Create vehicle type error:', error);
        res.status(500).json({ message: 'Failed to create vehicle type', error: error.message });
    }
};

exports.updateVehicleType = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status } = req.body;

        const vehicleType = await VehicleType.findByPk(id);
        if (!vehicleType) return res.status(404).json({ message: 'Vehicle Type not found' });

        await vehicleType.update({ name, status });
        res.json({ message: 'Vehicle Type updated successfully', vehicleType });
    } catch (error) {
        console.error('Update vehicle type error:', error);
        res.status(500).json({ message: 'Failed to update vehicle type' });
    }
};

exports.deleteVehicleType = async (req, res) => {
    try {
        const { id } = req.params;
        const vehicleType = await VehicleType.findByPk(id);
        if (!vehicleType) return res.status(404).json({ message: 'Vehicle Type not found' });

        await vehicleType.destroy();
        res.json({ message: 'Vehicle Type deleted successfully' });
    } catch (error) {
        console.error('Delete vehicle type error:', error);
        res.status(500).json({ message: 'Failed to delete vehicle type' });
    }
};
