const School = require('../models/School');
const Class = require('../models/Class');
const Section = require('../models/Section');
const BlockedIp = require('../models/BlockedIp');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const Currency = require('../models/Currency');
const Country = require('../models/Country');
const State = require('../models/State');
const District = require('../models/District');
const City = require('../models/City');
const Subject = require('../models/Subject');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const healSchoolData = async (school) => {
    let updated = false;
    const updateFields = {};

    // 1. Currency Healing
    if (!school.currency_id) {
        try {
            const Setting = require('../models/Setting');
            const setting = await Setting.findOne({ where: { key: 'system.default_currency', scope: 'global' } });
            let defaultCurrencyId = null;
            if (setting && setting.value) {
                const parsed = JSON.parse(setting.value);
                defaultCurrencyId = parsed.id;
            }
            if (!defaultCurrencyId) {
                const firstCurrency = await Currency.findOne({ order: [['id', 'ASC']] });
                if (firstCurrency) {
                    defaultCurrencyId = firstCurrency.id;
                }
            }
            if (defaultCurrencyId) {
                updateFields.currency_id = defaultCurrencyId;
                school.currency_id = defaultCurrencyId;
                updated = true;
            }
        } catch (e) {
            console.error('Failed to self-heal currency:', e);
        }
    }

    // 2. Subscription Plan Healing
    if (!school.subscription_plan_id) {
        try {
            const firstPlan = await SubscriptionPlan.findOne({ order: [['id', 'ASC']] });
            if (firstPlan) {
                updateFields.subscription_plan_id = firstPlan.id;
                school.subscription_plan_id = firstPlan.id;
                updated = true;
            }
        } catch (e) {
            console.error('Failed to self-heal subscription plan:', e);
        }
    }

    // 3. Location Healing
    let countryId = school.country_id;
    let stateId = school.state_id;
    let cityId = school.city_id;
    let countryName = school.country;
    let stateName = school.state;
    let cityName = school.city;

    // Resolve by City ID
    if (cityId && (!stateId || !countryId)) {
        try {
            const cityObj = await City.findByPk(cityId, {
                include: [{
                    model: State,
                    include: [Country]
                }]
            });
            if (cityObj) {
                if (!cityName) cityName = cityObj.name;
                if (!stateId) stateId = cityObj.state_id;
                if (cityObj.State) {
                    if (!stateName) stateName = cityObj.State.name;
                    if (!countryId) countryId = cityObj.State.country_id;
                    if (cityObj.State.Country && !countryName) countryName = cityObj.State.Country.name;
                }
            }
        } catch (e) {
            console.error('Failed healing by cityId:', e);
        }
    }

    // Resolve by State ID
    if (stateId && !countryId) {
        try {
            const stateObj = await State.findByPk(stateId, {
                include: [Country]
            });
            if (stateObj) {
                if (!stateName) stateName = stateObj.name;
                countryId = stateObj.country_id;
                if (stateObj.Country && !countryName) countryName = stateObj.Country.name;
            }
        } catch (e) {
            console.error('Failed healing by stateId:', e);
        }
    }

    // Resolve by City Name if City ID is null
    if (!cityId && cityName) {
        try {
            const cityObj = await City.findOne({
                where: { name: cityName },
                include: [{
                    model: State,
                    include: [Country]
                }]
            });
            if (cityObj) {
                cityId = cityObj.id;
                if (!stateId) stateId = cityObj.state_id;
                if (cityObj.State) {
                    if (!stateName) stateName = cityObj.State.name;
                    if (!countryId) countryId = cityObj.State.country_id;
                    if (cityObj.State.Country && !countryName) countryName = cityObj.State.Country.name;
                }
            }
        } catch (e) {
            console.error('Failed healing by cityName:', e);
        }
    }

    // Resolve by State Name if State ID is null
    if (!stateId && stateName) {
        try {
            const stateObj = await State.findOne({
                where: { name: stateName },
                include: [Country]
            });
            if (stateObj) {
                stateId = stateObj.id;
                if (!countryId) countryId = stateObj.country_id;
                if (stateObj.Country && !countryName) countryName = stateObj.Country.name;
            }
        } catch (e) {
            console.error('Failed healing by stateName:', e);
        }
    }

    // Resolve by Country Name or default to India (id: 1) if all else is missing
    if (!countryId) {
        if (countryName) {
            try {
                const countryObj = await Country.findOne({ where: { name: countryName } });
                if (countryObj) {
                    countryId = countryObj.id;
                }
            } catch (e) {
                console.error('Failed healing by countryName:', e);
            }
        }
        if (!countryId) {
            try {
                const india = await Country.findOne({ where: { name: 'India' } });
                if (india) {
                    countryId = india.id;
                    countryName = india.name;
                }
            } catch (e) {
                console.error('Failed healing to default India:', e);
            }
        }
    }

    if (countryId !== school.country_id) {
        updateFields.country_id = countryId;
        school.country_id = countryId;
        updated = true;
    }
    if (stateId !== school.state_id) {
        updateFields.state_id = stateId;
        school.state_id = stateId;
        updated = true;
    }
    if (cityId !== school.city_id) {
        updateFields.city_id = cityId;
        school.city_id = cityId;
        updated = true;
    }
    if (countryName !== school.country) {
        updateFields.country = countryName;
        school.country = countryName;
        updated = true;
    }
    if (stateName !== school.state) {
        updateFields.state = stateName;
        school.state = stateName;
        updated = true;
    }
    if (cityName !== school.city) {
        updateFields.city = cityName;
        school.city = cityName;
        updated = true;
    }

    if (updated) {
        console.log(`Self-healing school ID ${school.id}:`, updateFields);
        await school.update(updateFields);
    }
};


// ============ SCHOOL OPERATIONS ============

exports.getAllSchools = async (req, res) => {
    try {
        const { role, id: userId, school_id } = req.user;
        console.log('Fetching schools for:', { role, userId, school_id });

        let whereClause = {};

        // Filtering based on role
        if (role === 'owner') {
            whereClause.owner_id = userId;
        } else if (['school_admin', 'teacher', 'staff', 'student', 'parent'].includes(role)) {
            if (school_id) {
                whereClause.id = school_id;
            } else {
                console.log(`${role} has no school_id, returning empty list`);
                return res.json([]);
            }
        } else if (role !== 'super_admin') {
            // Any other role sees nothing
            return res.json([]);
        }

        console.log('Where clause:', whereClause);

        // Perform self-healing on matching schools first
        const rawSchools = await School.findAll({ where: whereClause });
        for (const s of rawSchools) {
            await healSchoolData(s);
        }

        const schools = await School.findAll({
            where: whereClause,
            include: [
                {
                    model: User,
                    as: 'owner',
                    attributes: ['id', 'name', 'username', 'role']
                },
                {
                    model: Currency,
                    attributes: ['id', 'name', 'code', 'symbol']
                },
                {
                    model: User,
                    as: 'admins',
                    attributes: ['id', 'name', 'username', 'role', 'permissions'],
                    where: { role: { [require('sequelize').Op.in]: ['school_admin', 'owner'] } },
                    required: false
                },
                {
                    model: Country,
                    as: 'countryDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: State,
                    as: 'stateDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: District,
                    as: 'districtDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: City,
                    as: 'cityDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: SubscriptionPlan,
                    as: 'subscriptionPlan',
                    attributes: ['id', 'name', 'price', 'duration_months']
                }
            ],

            order: [['createdAt', 'DESC']],
        });

        console.log(`Found ${schools.length} schools`);

        // Fetch system default currency setting for fallback
        let defaultCurrency = null;
        try {
            const Setting = require('../models/Setting');
            const setting = await Setting.findOne({ where: { key: 'system.default_currency', scope: 'global' } });
            if (setting && setting.value) {
                const parsed = JSON.parse(setting.value);
                defaultCurrency = {
                    id: parsed.id || null,
                    name: parsed.name || '',
                    code: parsed.code || '',
                    symbol: parsed.symbol || ''
                };
            }
        } catch (e) {
            console.error('Failed to load default currency in getAllSchools:', e);
        }

        // Map schools to format the response (specifically aliasing subscriptionPlan to plan)
        const formattedSchools = schools.map(school => {
            const schoolData = school.get({ plain: true });
            if (schoolData.subscriptionPlan) {
                schoolData.plan = schoolData.subscriptionPlan;
                delete schoolData.subscriptionPlan;
            }
            if (!schoolData.Currency && defaultCurrency) {
                schoolData.Currency = defaultCurrency;
                schoolData.currency_id = defaultCurrency.id;
            }
            return schoolData;
        });

        // Check for subscription expiration for school_admin
        if (role === 'school_admin' && formattedSchools.length > 0) {
            const school = formattedSchools[0];
            if (school.plan) {
                const createdDate = new Date(school.createdAt);
                const durationMonths = school.plan.duration_months;

                // Calculate expiry date
                const expiryDate = new Date(createdDate);
                expiryDate.setMonth(expiryDate.getMonth() + durationMonths);

                const currentDate = new Date();

                if (currentDate > expiryDate) {
                    console.log(`Subscription expired for school ${school.name} (ID: ${school.id})`);
                    return res.json({
                        logout: true,
                        message: 'Your subscription plan has expired. Please contact support.'
                    });
                }
            }
        }

        res.json(formattedSchools);
    } catch (error) {
        console.error('Get schools error (Full):', error);

        // Fallback: Try fetching without includes (Basic Info only)
        try {
            console.log('Attempting fallback fetch (No associations)...');
            // Re-define whereClause in scope or assume it's accessible (it is in same scope)
            // But we need to ensure whereClause didn't depend on Includes (it didn't, only on role)

            // We need to re-copy the const { role... } logic or just reuse whereClause variable from above
            // The previous code block has whereClause in scope.

            // Note: whereClause might need adjustment if it relied on aliases, but here it is simple ID checks.

            // To be safe, we will just fetch the basics for the specific school if school_id is known

            const { school_id } = req.user;
            let fallbackWhere = {};
            if (req.user.role === 'school_admin' && school_id) fallbackWhere.id = school_id;
            if (req.user.role === 'owner') fallbackWhere.owner_id = req.user.id;

            if (Object.keys(fallbackWhere).length === 0 && req.user.role !== 'super_admin') {
                return res.json([]);
            }

            const fallbackSchools = await School.findAll({ where: fallbackWhere, limit: 10 });
            console.log('Fallback fetch success:', fallbackSchools.length);

            // Return fallback data but maybe attach a warning? No, just data is better than error.
            return res.json(fallbackSchools);

        } catch (fallbackError) {
            console.error('Fallback fetch also failed:', fallbackError);
            res.status(500).json({
                message: 'Failed to fetch schools (Critical)',
                error: fallbackError.message
            });
        }
    }
};

exports.getSchoolById = async (req, res) => {
    try {
        const { id } = req.params;
        const { role, id: userId } = req.user;

        // Perform self-healing before fetching with all includes
        const rawSchool = await School.findByPk(id);
        if (rawSchool) {
            await healSchoolData(rawSchool);
        }

        const school = await School.findByPk(id, {
            include: [
                {
                    model: Class,
                    include: [{ model: Section }]
                },
                {
                    model: Subject
                },
                {
                    model: User,
                    as: 'owner',
                    attributes: ['id', 'name', 'username', 'role']
                },
                {
                    model: Currency,
                    attributes: ['id', 'name', 'code', 'symbol']
                },
                {
                    model: User,
                    as: 'admins',
                    attributes: ['id', 'name', 'username', 'role', 'permissions'],
                    where: { role: { [require('sequelize').Op.in]: ['school_admin', 'owner'] } },
                    required: false
                },
                {
                    model: Country,
                    as: 'countryDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: State,
                    as: 'stateDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: District,
                    as: 'districtDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: City,
                    as: 'cityDetails',
                    attributes: ['id', 'name']
                },
                {
                    model: SubscriptionPlan,
                    as: 'subscriptionPlan',
                    attributes: ['id', 'name', 'price', 'duration_months']
                }
            ]
        });

        if (!school) {
            return res.status(404).json({ message: 'School not found' });
        }

        // Role-based access check
        if (role === 'owner' && school.owner_id !== userId) {
            return res.status(403).json({ message: 'Unauthorized: You do not own this school' });
        } else if (role === 'school_admin' && req.user.school_id !== school.id) {
            return res.status(403).json({ message: 'Unauthorized: You can only view your assigned school' });
        }

        const schoolData = school.get({ plain: true });
        if (schoolData.subscriptionPlan) {
            schoolData.plan = schoolData.subscriptionPlan;
            delete schoolData.subscriptionPlan;
        }

        if (!schoolData.Currency) {
            try {
                const Setting = require('../models/Setting');
                const setting = await Setting.findOne({ where: { key: 'system.default_currency', scope: 'global' } });
                if (setting && setting.value) {
                    const parsed = JSON.parse(setting.value);
                    schoolData.Currency = {
                        id: parsed.id || null,
                        name: parsed.name || '',
                        code: parsed.code || '',
                        symbol: parsed.symbol || ''
                    };
                    schoolData.currency_id = parsed.id || null;
                }
            } catch (e) {
                console.error('Failed to load default currency in getSchoolById:', e);
            }
        }

        res.json(schoolData);
    } catch (error) {
        console.error('Get school by id error:', error);
        res.status(500).json({ message: 'Failed to fetch school details' });
    }
};

exports.createSchool = async (req, res) => {
    try {
        const { name, address, city, state, pincode, phone, email, adminUsername, adminPassword, adminName, owner_id, adminRole, currency_id, country_id, state_id, city_id, subscription_plan_id, permissions, long_description, short_description, student_limit, staff_limit, month_wise_fee, composition_wise_fee, bypass_password, bypass_password_expiry, admission_no_format, scholar_no_format, custom_domain, translation_lang, sms_provider } = req.body;

        if (!name) {
            return res.status(400).json({ message: 'School name is required', field: 'name' });
        }

        const { role, id: userId } = req.user;
        let finalOwnerId = owner_id;

        // If logged in as owner, they are the owner of the new school
        if (role === 'owner') {
            finalOwnerId = userId;
        }

        // Uniqueness checks — school name per owner
        const nameWhereClause = { name };
        if (finalOwnerId) nameWhereClause.owner_id = finalOwnerId;
        const existingSchoolName = await School.findOne({ where: nameWhereClause });
        if (existingSchoolName) {
            return res.status(400).json({ message: 'A school with this name already exists', field: 'name' });
        }

        // Unique email check
        if (email) {
            const existingEmail = await School.findOne({ where: { email } });
            if (existingEmail) {
                return res.status(400).json({ message: 'A school with this email already exists', field: 'email' });
            }
        }

        // Unique phone check
        if (phone) {
            const existingPhone = await School.findOne({ where: { phone } });
            if (existingPhone) {
                return res.status(400).json({ message: 'A school with this phone number already exists', field: 'phone' });
            }
        }

        // Unique custom domain check
        if (custom_domain && custom_domain.trim() !== '') {
            const existingDomain = await School.findOne({ where: { custom_domain: custom_domain.trim() } });
            if (existingDomain) {
                return res.status(400).json({ message: 'A school with this custom domain already exists', field: 'custom_domain' });
            }
        }

        // Unique admin username check
        if (adminUsername) {
            const existingUser = await User.findOne({ where: { username: adminUsername } });
            if (existingUser) {
                return res.status(400).json({ message: 'Username already exists', field: 'adminUsername' });
            }
        }

        const roleToCreate = adminRole || (role === 'super_admin' ? 'owner' : 'school_admin');

        // Create a new user (either owner or school_admin) if credentials provided
        if (adminUsername && adminPassword) {
            const hashedPassword = await bcrypt.hash(adminPassword, 10);
            const adminUser = await User.create({
                name: adminName || `${name} ${roleToCreate === 'owner' ? 'Owner' : 'Admin'}`,
                username: adminUsername,
                password: hashedPassword,
                role: roleToCreate,
                permissions: permissions || {}
            });

            // If we're creating an 'owner', they become the owner of the school
            if (roleToCreate === 'owner' && !finalOwnerId) {
                finalOwnerId = adminUser.id;
            }
        }

        // Create school
        const school = await School.create({
            name,
            address,
            city,
            state,
            district: req.body.district,
            pincode,
            phone,
            email,
            owner_id: finalOwnerId,
            currency_id: currency_id || null,
            country_id: country_id || null,
            state_id: state_id || null,
            district_id: req.body.district_id || null,
            city_id: city_id || null,
            subscription_plan_id: subscription_plan_id || null,
            student_limit: student_limit || null,
            staff_limit: staff_limit || null,
            long_description,
            short_description,
            status: 'active',
            month_wise_fee: month_wise_fee !== undefined ? month_wise_fee : true,
            composition_wise_fee: composition_wise_fee !== undefined ? composition_wise_fee : false,
            bypass_password: bypass_password || null,
            bypass_password_expiry: bypass_password_expiry || null,
            admission_no_format: admission_no_format || 'ADM-{YEAR}-{SEQ}',
            scholar_no_format: scholar_no_format || 'SCH-{YEAR}-{SEQ}',
            custom_domain: custom_domain ? custom_domain.trim() : null,
            translation_lang: translation_lang || 'hi',
            sms_provider: sms_provider || 'messageindia',
        });


        // Update the created user's school_id
        if (adminUsername) {
            await User.update({ school_id: school.id }, { where: { username: adminUsername } });
        }

        // Send SMS to school/admin phone with credentials if created
        if (adminUsername && adminPassword && phone) {
            try {
                const Setting = require('../models/Setting');
                const globalConfigSetting = await Setting.findOne({
                    where: { key: 'sms.provider_config', scope: 'global' }
                });
                let globalConfig = null;
                if (globalConfigSetting && globalConfigSetting.value) {
                    globalConfig = JSON.parse(globalConfigSetting.value);
                }

                const finalUsername = (globalConfig && globalConfig.username) || 'durgesh22';
                const finalApikey = (globalConfig && globalConfig.apikey) || '401b58b7-0b67-4005-a50d-9cbcb9321277';
                const finalSendername = (globalConfig && globalConfig.sendername) || 'ONUPSC';
                const finalPeid = (globalConfig && globalConfig.peid) || '1701177321319149282';
                const finalTemplateid = (globalConfig && globalConfig.templateid) || '1707177339434283426';

                const roleName = roleToCreate === 'owner' ? 'Owner' : 'School Admin';
                const messageText = `Dear ${adminName || name}, Your ${roleName} account for ${name} has been created successfully. Username: ${adminUsername}, Password: ${adminPassword}.`;

                const queryParams = new URLSearchParams();
                queryParams.set('username', finalUsername);
                queryParams.set('apikey', finalApikey);
                queryParams.set('message', messageText);
                queryParams.set('sendername', finalSendername);
                queryParams.set('smstype', 'TRANS');
                queryParams.set('numbers', phone);
                queryParams.set('peid', finalPeid);
                queryParams.set('templateid', finalTemplateid);

                const targetUrl = `http://sms.messageindia.in/v2/sendSMS?${queryParams.toString().replace(/\+/g, '%20')}`;
                console.log(`[schoolController] Sending admin credentials SMS to ${phone}. URL: ${targetUrl}`);
                
                const smsRes = await fetch(targetUrl);
                const smsResText = await smsRes.text();
                console.log(`[schoolController] SMS Gateway Response:`, smsResText);
            } catch (smsError) {
                console.error('[schoolController] Failed to send school creation SMS:', smsError);
            }
        }

        // Create initial classes if provided
        if (req.body.classes && Array.isArray(req.body.classes) && req.body.classes.length > 0) {
            try {
                const classPromises = req.body.classes.map(className =>
                    Class.create({ name: className, school_id: school.id, status: 'active' })
                );
                const createdClasses = await Promise.all(classPromises);

                // Add sections to these new classes if provided
                if (req.body.sections && Array.isArray(req.body.sections) && req.body.sections.length > 0) {
                    const sectionPromises = [];
                    for (const cls of createdClasses) {
                        for (const secName of req.body.sections) {
                            sectionPromises.push(Section.create({ name: secName, class_id: cls.id, status: 'active' }));
                        }
                    }
                    await Promise.all(sectionPromises);
                }
            } catch (err) {
                console.error("Failed to create initial classes:", err);
            }
        }

        // Create initial subjects if provided
        if (req.body.subjects && Array.isArray(req.body.subjects) && req.body.subjects.length > 0) {
            try {
                const subjectPromises = req.body.subjects.map(subjectName =>
                    Subject.create({ name: subjectName, school_id: school.id, status: 'active' })
                );
                await Promise.all(subjectPromises);
            } catch (err) {
                console.error("Failed to create initial subjects:", err);
            }
        }

        res.status(201).json({ message: 'School created successfully', school });
    } catch (error) {
        console.error('Create school error:', error);
        if (error.name === 'SequelizeUniqueConstraintError') {
            const field = error.fields && Object.keys(error.fields)[0];
            if (field === 'username') return res.status(400).json({ message: 'Username already exists', field: 'adminUsername' });
            if (field === 'email') return res.status(400).json({ message: 'A school with this email already exists', field: 'email' });
            if (field === 'name') return res.status(400).json({ message: 'A school with this name already exists', field: 'name' });
            return res.status(400).json({ message: 'A unique constraint was violated' });
        }
        res.status(500).json({ message: 'Failed to create school' });
    }
};

exports.updateSchool = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, address, city, state, pincode, phone, email, status, currency_id, country_id, state_id, city_id, adminPassword, subscription_plan_id, student_limit, staff_limit, permissions, logo, images, report_card_template, admission_no_format, scholar_no_format, long_description, short_description, adminName, adminUsername, month_wise_fee, composition_wise_fee, bypass_password, bypass_password_expiry, wallet_balance, sms_credits, calling_balance, whatsapp_credits, wallet_expiry, custom_domain, translation_lang, sms_provider } = req.body;

        const { role, id: userId } = req.user;

        const school = await School.findByPk(id);
        if (!school) {
            return res.status(404).json({ message: 'School not found' });
        }

        // Role-based access check
        if (role === 'owner' && school.owner_id !== userId) {
            return res.status(403).json({ message: 'Unauthorized: You do not own this school' });
        } else if (role === 'school_admin' && req.user.school_id !== school.id) {
            return res.status(403).json({ message: 'Unauthorized: You can only update your assigned school' });
        }

        // Uniqueness checks on update (skip if same as existing)
        if (name && name !== school.name) {
            const nameWhereClause = { name };
            if (school.owner_id) nameWhereClause.owner_id = school.owner_id;
            const existingName = await School.findOne({ where: nameWhereClause });
            if (existingName) {
                return res.status(400).json({ message: 'A school with this name already exists', field: 'name' });
            }
        }
        if (email && email !== school.email) {
            const existingEmail = await School.findOne({ where: { email } });
            if (existingEmail) {
                return res.status(400).json({ message: 'A school with this email already exists', field: 'email' });
            }
        }
        if (phone && phone !== school.phone) {
            const existingPhone = await School.findOne({ where: { phone } });
            if (existingPhone) {
                return res.status(400).json({ message: 'A school with this phone number already exists', field: 'phone' });
            }
        }
        if (custom_domain && custom_domain !== school.custom_domain && custom_domain.trim() !== '') {
            const existingDomain = await School.findOne({ 
                where: { 
                    custom_domain: custom_domain.trim(),
                    id: { [require('sequelize').Op.ne]: id }
                } 
            });
            if (existingDomain) {
                return res.status(400).json({ message: 'A school with this custom domain already exists', field: 'custom_domain' });
            }
        }

        await school.update({
            name, address, city, state, district: req.body.district, pincode, phone, email, status,
            currency_id: currency_id !== undefined ? (currency_id === '' ? null : currency_id) : school.currency_id,
            country_id: country_id !== undefined ? (country_id === '' ? null : country_id) : school.country_id,
            state_id: state_id !== undefined ? (state_id === '' ? null : state_id) : school.state_id,
            district_id: req.body.district_id !== undefined ? (req.body.district_id === '' ? null : req.body.district_id) : school.district_id,
            city_id: city_id !== undefined ? (city_id === '' ? null : city_id) : school.city_id,
            subscription_plan_id: subscription_plan_id !== undefined ? (subscription_plan_id === '' ? null : subscription_plan_id) : school.subscription_plan_id,
            student_limit: student_limit !== undefined ? (student_limit === '' || student_limit === null ? null : student_limit) : school.student_limit,
            staff_limit: staff_limit !== undefined ? (staff_limit === '' || staff_limit === null ? null : staff_limit) : school.staff_limit,
            logo,
            images,
            report_card_template,
            admission_no_format,
            scholar_no_format,
            long_description,
            short_description,
            month_wise_fee,
            composition_wise_fee,
            bypass_password,
            bypass_password_expiry,
            wallet_balance: wallet_balance !== undefined ? wallet_balance : school.wallet_balance,
            sms_credits: sms_credits !== undefined ? sms_credits : school.sms_credits,
            calling_balance: calling_balance !== undefined ? calling_balance : school.calling_balance,
            whatsapp_credits: whatsapp_credits !== undefined ? whatsapp_credits : school.whatsapp_credits,
            wallet_expiry: wallet_expiry !== undefined ? wallet_expiry : school.wallet_expiry,
            custom_domain: custom_domain !== undefined ? (custom_domain ? custom_domain.trim() : null) : school.custom_domain,
            translation_lang: translation_lang !== undefined ? translation_lang : school.translation_lang,
            sms_provider: sms_provider !== undefined ? sms_provider : school.sms_provider
        });

        // Update Admin Password or Permissions
        const adminUser = await User.findOne({ 
            where: { 
                school_id: id, 
                role: { [require('sequelize').Op.in]: ['school_admin', 'owner'] }
            } 
        });
        if (adminUser) {
            const updateData = {};
            if (adminName) updateData.name = adminName;

            if (adminUsername && adminUsername !== adminUser.username) {
                const existingUser = await User.findOne({ where: { username: adminUsername } });
                if (existingUser) {
                    return res.status(400).json({ message: 'Username already exists', field: 'adminUsername' });
                }
                updateData.username = adminUsername;
            }

            if (adminPassword) {
                updateData.password = await bcrypt.hash(adminPassword, 10);
            }
            if (permissions) {
                updateData.permissions = permissions;
            }
            if (Object.keys(updateData).length > 0) {
                await adminUser.update(updateData);
            }
        }

        // Add new classes if provided
        if (req.body.classes && Array.isArray(req.body.classes) && req.body.classes.length > 0) {
            try {
                const classPromises = req.body.classes.map(async (className) => {
                    // Check existence first to avoid Unique Errors if not handled by DB
                    const existing = await Class.findOne({ where: { name: className, school_id: id } });
                    if (!existing) {
                        return Class.create({ name: className, school_id: id, status: 'active' });
                    }
                });
                await Promise.all(classPromises);
            } catch (err) {
                console.error("Failed to update classes:", err);
            }
        }

        // Add new subjects if provided
        if (req.body.subjects && Array.isArray(req.body.subjects) && req.body.subjects.length > 0) {
            try {
                const subjectPromises = req.body.subjects.map(async (subjectName) => {
                    const existing = await Subject.findOne({ where: { name: subjectName, school_id: id } });
                    if (!existing) {
                        return Subject.create({ name: subjectName, school_id: id, status: 'active' });
                    }
                });
                await Promise.all(subjectPromises);
            } catch (err) {
                console.error("Failed to update subjects:", err);
            }
        }

        // Add new sections if provided (Bulk assign to all classes)
        if (req.body.sections && Array.isArray(req.body.sections) && req.body.sections.length > 0) {
            try {
                // Get all active classes for this school
                const classes = await Class.findAll({ where: { school_id: id, status: 'active' } });

                if (classes.length > 0) {
                    const sectionPromises = [];

                    for (const cls of classes) {
                        for (const sectionName of req.body.sections) {
                            sectionPromises.push((async () => {
                                const existing = await Section.findOne({ where: { name: sectionName, class_id: cls.id } });
                                if (!existing) {
                                    return Section.create({ name: sectionName, class_id: cls.id, status: 'active' });
                                }
                            })());
                        }
                    }

                    await Promise.all(sectionPromises);
                }
            } catch (err) {
                console.error("Failed to update sections:", err);
            }
        }

        res.json({ message: 'School updated successfully', school });
    } catch (error) {
        console.error('Update school error:', error);
        res.status(500).json({ message: 'Failed to update school' });
    }
};

exports.deleteSchool = async (req, res) => {
    try {
        const { id } = req.params;
        const { password } = req.body;

        if (!password) {
            return res.status(400).json({ message: 'Password is required to delete school' });
        }

        const school = await School.findByPk(id);
        if (!school) {
            return res.status(404).json({ message: 'School not found' });
        }

        // Role-based access check
        if (req.user.role === 'owner' && school.owner_id !== req.user.id) {
            return res.status(403).json({ message: 'Unauthorized: You do not own this school' });
        }

        // Verify password of the current logged in user
        const user = await User.findByPk(req.user.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid password' });
        }

        await school.destroy();
        res.json({ message: 'School deleted successfully' });
    } catch (error) {
        console.error('Delete school error:', error);
        res.status(500).json({ message: 'Failed to delete school' });
    }
};

// ============ CLASS OPERATIONS ============

exports.getClassesBySchool = async (req, res) => {
    try {
        const { schoolId } = req.params;
        const classes = await Class.findAll({
            where: { school_id: schoolId },
            include: [{ model: Section }],
            order: [['name', 'ASC']],
        });
        res.json(classes);
    } catch (error) {
        console.error('Get classes error:', error);
        res.status(500).json({ message: 'Failed to fetch classes' });
    }
};

exports.createClass = async (req, res) => {
    try {
        const { name, school_id } = req.body;

        if (!name || !school_id) {
            return res.status(400).json({ message: 'Class name and school_id are required' });
        }

        const classItem = await Class.create({ name, school_id, status: 'active' });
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
        if (!classItem) {
            return res.status(404).json({ message: 'Class not found' });
        }

        await classItem.update({ name, status });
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

        if (!classItem) {
            return res.status(404).json({ message: 'Class not found' });
        }

        await classItem.destroy();
        res.json({ message: 'Class deleted successfully' });
    } catch (error) {
        console.error('Delete class error:', error);
        res.status(500).json({ message: 'Failed to delete class' });
    }
};

// ============ SECTION OPERATIONS ============

exports.getSectionsByClass = async (req, res) => {
    try {
        const { classId } = req.params;
        const sections = await Section.findAll({
            where: { class_id: classId },
            order: [['name', 'ASC']],
        });
        res.json(sections);
    } catch (error) {
        console.error('Get sections error:', error);
        res.status(500).json({ message: 'Failed to fetch sections' });
    }
};

exports.createSection = async (req, res) => {
    try {
        const { name, class_id } = req.body;

        if (!name || !class_id) {
            return res.status(400).json({ message: 'Section name and class_id are required' });
        }

        const section = await Section.create({ name, class_id, status: 'active' });
        res.status(201).json({ message: 'Section created successfully', section });
    } catch (error) {
        console.error('Create section error:', error);
        res.status(500).json({ message: 'Failed to create section' });
    }
};

exports.updateSection = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, status } = req.body;

        const section = await Section.findByPk(id);
        if (!section) {
            return res.status(404).json({ message: 'Section not found' });
        }

        await section.update({ name, status });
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

        if (!section) {
            return res.status(404).json({ message: 'Section not found' });
        }

        await section.destroy();
        res.json({ message: 'Section deleted successfully' });
    } catch (error) {
        console.error('Delete section error:', error);
        res.status(500).json({ message: 'Failed to delete section' });
    }
};

// ============ GENERATE UNIVERSAL CODES (BULK BACKFILL) ============

exports.generateUniversalCodes = async (req, res) => {
    try {
        const { id: schoolId } = req.params;
        const crypto = require('crypto');
        const fs = require('fs');
        const path = require('path');
        const Student = require('../models/Student');

        // Load school
        const school = await School.findByPk(schoolId);
        if (!school) return res.status(404).json({ message: 'School not found' });

        // Resolve format: school override → global system setting → hardcoded default
        let format = school.universal_code_format;
        if (!format) {
            const settingsFile = path.join(__dirname, '../../system_settings.json');
            try {
                if (fs.existsSync(settingsFile)) {
                    const sys = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
                    format = sys.universal_code_format;
                }
            } catch (e) { /* ignore */ }
        }
        if (!format) format = 'UC-{SCHOOL_ID}-{YEAR}-{SEQ}';

        // Get a short abbreviation from school name
        const schoolAbbr = (school.name || 'SCH')
            .split(/\s+/)
            .map(w => w[0]?.toUpperCase() || '')
            .join('')
            .slice(0, 4) || 'SCH';

        // Find all students without a universal_code
        const { Op } = require('sequelize');
        const students = await Student.findAll({
            where: {
                school_id: schoolId,
                [Op.or]: [
                    { universal_code: null },
                    { universal_code: '' }
                ]
            },
            attributes: ['id'],
            order: [['id', 'ASC']]
        });

        const totalWithout = students.length;
        if (totalWithout === 0) {
            const totalWith = await Student.count({ where: { school_id: schoolId } });
            return res.json({
                message: 'All students already have a Universal Code.',
                generated: 0,
                already_had: totalWith,
                total: totalWith
            });
        }

        const year = new Date().getFullYear().toString();
        let generated = 0;

        for (let i = 0; i < students.length; i++) {
            const seq = String(i + 1).padStart(4, '0');
            const rand = crypto.randomBytes(2).toString('hex').toUpperCase();

            const code = format
                .replace('{SCHOOL_ID}', String(schoolId))
                .replace('{YEAR}', year)
                .replace('{SEQ}', seq)
                .replace('{SCHOOL}', schoolAbbr)
                .replace('{RAND}', rand);

            try {
                await Student.update(
                    { universal_code: code },
                    { where: { id: students[i].id } }
                );
                generated++;
            } catch (err) {
                // Likely a duplicate (RAND collision) — retry with fresh random
                const code2 = format
                    .replace('{SCHOOL_ID}', String(schoolId))
                    .replace('{YEAR}', year)
                    .replace('{SEQ}', seq)
                    .replace('{SCHOOL}', schoolAbbr)
                    .replace('{RAND}', crypto.randomBytes(2).toString('hex').toUpperCase() + i);
                try {
                    await Student.update({ universal_code: code2 }, { where: { id: students[i].id } });
                    generated++;
                } catch (_) { /* skip */ }
            }
        }

        const totalStudents = await Student.count({ where: { school_id: schoolId } });
        res.json({
            message: `Universal Codes generated successfully for ${generated} student(s).`,
            generated,
            already_had: totalStudents - totalWithout,
            total: totalStudents,
            format_used: format
        });

    } catch (error) {
        console.error('Generate universal codes error:', error);
        res.status(500).json({ message: 'Failed to generate universal codes', error: error.message });
    }
};


let cachedIp = null;
let lastFetched = 0;

exports.getServerIp = async (req, res) => {
    try {
        const now = Date.now();
        // Cache IP lookup for 1 hour to prevent hitting ipify too frequently
        if (cachedIp && (now - lastFetched < 3600000)) {
            return res.json({ ip: cachedIp });
        }

        const dns = require('dns');
        const http = require('http');

        const getPublicIp = () => {
            return new Promise((resolve, reject) => {
                const request = http.get('http://api.ipify.org', { timeout: 3000 }, (response) => {
                    let data = '';
                    response.on('data', (chunk) => data += chunk);
                    response.on('end', () => resolve(data.trim()));
                });
                request.on('error', (err) => reject(err));
                request.on('timeout', () => {
                    request.destroy();
                    reject(new Error('Timeout'));
                });
            });
        };

        const ip = await getPublicIp().catch(async (err) => {
            console.log('Failed to fetch public IP via ipify, trying local interface/DNS lookup...');
            return new Promise((resolve) => {
                dns.lookup(require('os').hostname(), (err, add) => {
                    if (err || !add) resolve('76.76.21.21'); // Absolute fallback
                    else resolve(add);
                });
            });
        });

        cachedIp = ip;
        lastFetched = now;
        res.json({ ip });
    } catch (error) {
        console.error('getServerIp error:', error);
        res.json({ ip: cachedIp || '76.76.21.21' });
    }
};

exports.getBlockedIps = async (req, res) => {
    try {
        const list = await BlockedIp.findAll({
            order: [['updatedAt', 'DESC']]
        });
        res.json(list);
    } catch (error) {
        console.error('getBlockedIps error:', error);
        res.status(500).json({ message: 'Failed to fetch blocked IP list' });
    }
};

exports.deleteBlockedIp = async (req, res) => {
    try {
        const { id } = req.params;
        const record = await BlockedIp.findByPk(id);
        if (!record) {
            return res.status(404).json({ message: 'IP record not found' });
        }
        await record.destroy();
        res.json({ message: 'IP unblocked successfully' });
    } catch (error) {
        console.error('deleteBlockedIp error:', error);
        res.status(500).json({ message: 'Failed to unblock IP' });
    }
};

