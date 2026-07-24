const Student = require('../models/Student');
const { Sequelize } = require('sequelize');
const Class = require('../models/Class');
const Section = require('../models/Section');
const School = require('../models/School');
const Session = require('../models/Session');
const TransportRoute = require('../models/TransportRoute');
const { Readable } = require('stream');
const csv = require('csv-parser');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const cache = require('../utils/cache');
const { generateUniversalCode } = require('../utils/universalCode');

const invalidateStudentCache = (schoolId) => {
    const keys = cache.keys();
    const keysToDelete = keys.filter(key => key.startsWith(`students_${schoolId}`));
    if (keysToDelete.length > 0) {
        cache.del(keysToDelete);
    }
};

/**
 * GET /students/next-universal-code
 * Returns a preview of the next universal code that would be generated for this school.
 * Does NOT create any student — purely informational.
 */
exports.previewUniversalCode = async (req, res) => {
    try {
        const { school_id, role } = req.user;
        const targetSchoolId = (role === 'owner' || role === 'super_admin') && req.query.school_id
            ? parseInt(req.query.school_id)
            : school_id;

        const schoolInfo = targetSchoolId ? await School.findByPk(targetSchoolId) : null;
        const code = await generateUniversalCode(Student, schoolInfo, targetSchoolId || 0);
        res.json({ code });
    } catch (error) {
        console.error('Preview universal code error:', error);
        res.status(500).json({ code: null, error: error.message });
    }
};

/**
 * GET /students/next-numbers
 * Returns the next sequential Admission No and Scholar No based on the school's configured formats.
 * Uses tokens: {YEAR} = current year, {SEQ} = zero-padded sequence, {SCHOOL} = school short code.
 * Does NOT reserve or create anything — purely informational for the Add Student form.
 */
exports.previewNextNumbers = async (req, res) => {
    try {
        const { school_id, role } = req.user;
        const targetSchoolId = (role === 'owner' || role === 'super_admin') && req.query.school_id
            ? parseInt(req.query.school_id)
            : school_id;

        const schoolInfo = targetSchoolId ? await School.findByPk(targetSchoolId) : null;

        const admFormat = (schoolInfo && schoolInfo.admission_no_format) || 'ADM-{YEAR}-{SEQ}';
        const schFormat = (schoolInfo && schoolInfo.scholar_no_format) || 'SCH-{YEAR}-{SEQ}';
        const schoolCode = (schoolInfo && schoolInfo.name)
            ? schoolInfo.name.replace(/[^A-Z0-9]/gi, '').substring(0, 4).toUpperCase()
            : 'SCH';

        // Count existing students for this school to determine starting sequence number
        const studentCount = await Student.count({ where: { school_id: targetSchoolId } });
        let nextSeq = studentCount + 1;
        const year = new Date().getFullYear().toString();

        const applyFormat = (fmt, seqStr) =>
            fmt
                .replace(/{YEAR}/g, year)
                .replace(/{SEQ}/g, seqStr)
                .replace(/{SCHOOL}/g, schoolCode);

        let admissionNumber = '';
        let scholarNo = '';
        let isUnique = false;

        // Ensure BOTH the generated admission_number and scholar_no are unique globally (including soft-deleted records)
        while (!isUnique) {
            const seqPadded = String(nextSeq).padStart(4, '0');
            const candidateAdm = applyFormat(admFormat, seqPadded);
            const candidateSch = applyFormat(schFormat, seqPadded);

            const existingAdm = await Student.findOne({
                where: { admission_number: candidateAdm },
                paranoid: false
            });

            const existingSch = await Student.findOne({
                where: { scholar_no: candidateSch },
                paranoid: false
            });

            if (!existingAdm && !existingSch) {
                admissionNumber = candidateAdm;
                scholarNo = candidateSch;
                isUnique = true;
            } else {
                nextSeq++;
            }
        }

        res.json({
            admission_number: admissionNumber,
            scholar_no: scholarNo,
            admission_no_format: admFormat,
            scholar_no_format: schFormat,
            next_seq: nextSeq
        });
    } catch (error) {
        console.error('Preview next numbers error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.checkUniqueness = async (req, res) => {
    try {
        const { field, value, exclude_id } = req.query;
        if (!field || !value) {
            return res.status(400).json({ message: 'Field and value are required' });
        }

        const allowedFields = ['admission_number', 'scholar_no', 'username', 'parent_username'];
        if (!allowedFields.includes(field)) {
            return res.status(400).json({ message: 'Invalid field' });
        }

        const { Op } = require('sequelize');
        const whereClause = { [field]: value };
        if (exclude_id) {
            whereClause.id = { [Op.ne]: parseInt(exclude_id) };
        }

        const existing = await Student.findOne({
            where: whereClause,
            paranoid: false
        });

        res.json({ available: !existing });
    } catch (error) {
        console.error('Check uniqueness error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.exportUdiseCsv = async (req, res) => {
    try {
        const { school_id } = req.user;

        const students = await Student.findAll({
            where: { school_id },
            include: [
                { model: Class, attributes: ['name'] },
                { model: Section, attributes: ['name'] }
            ],
            order: [['name', 'ASC']]
        });

        const headers = [
            'UDISE_SCHOOL_CODE',
            'SCHOLAR_NO',
            'ADMISSION_NUMBER',
            'ADMISSION_DATE',
            'STUDENT_NAME',
            'GENDER',
            'DATE_OF_BIRTH',
            'ROLL_NUMBER',
            'FATHER_NAME',
            'MOTHER_NAME',
            'CLASS_NAME',
            'SECTION_NAME',
            'STUDENT_AADHAAR',
            'NAME_ON_AADHAAR',
            'SOCIAL_CATEGORY',
            'MINORITY_GROUP',
            'MOTHER_TONGUE',
            'BPL_BENEFICIARY',
            'EWS_BENEFICIARY',
            'CWSN_STATUS',
            'FREE_TEXTBOOKS',
            'FREE_UNIFORMS',
            'DIGITAL_DEVICE_ACCESS',
            'PREVIOUS_CLASS_STATUS',
            'ATTENDANCE_DAYS',
            'HEIGHT_CM',
            'WEIGHT_KG',
            'PERMANENT_EDUCATION_NUMBER(PEN)',
            'APAAR_ID'
        ];

        const escapeCell = (val) => {
            const s = (val === null || val === undefined) ? '' : String(val);
            return `"${s.replace(/"/g, '""')}"`;
        };

        const rows = students.map(s => {
            let ud = {};
            try {
                ud = (typeof s.udise_data === 'string') ? JSON.parse(s.udise_data) : (s.udise_data || {});
            } catch (e) { ud = {}; }

            return [
                '09020405202',
                s.scholar_no || '',
                s.admission_number || '',
                s.admission_date || '',
                s.name || '',
                s.gender ? s.gender.toUpperCase() : 'MALE',
                s.date_of_birth || '',
                s.roll_number || '',
                s.father_name || '',
                s.mother_name || '',
                s.Class ? s.Class.name : '',
                s.Section ? s.Section.name : '',
                ud.student_aadhar || '',
                ud.aadhar_name || '',
                ud.social_category || 'General',
                ud.minority_group || 'None',
                ud.mother_tongue || 'Hindi',
                ud.bpl_status || 'No',
                ud.ews_status || 'No',
                ud.cwsn_status || 'No',
                ud.free_textbooks || 'Yes',
                ud.free_uniforms || 'Yes',
                ud.digital_device || 'No',
                ud.previous_class_status || 'Promoted',
                ud.attendance_days || '210',
                s.height || '',
                s.weight || '',
                s.pen_id || '',
                s.apaar_id || ''
            ].map(escapeCell).join(',');
        });

        const csvContent = [headers.join(','), ...rows].join('\r\n');
        const date = new Date().toISOString().split('T')[0];
        const filename = `UDISE_Plus_Bulk_Template_${date}.csv`;

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Cache-Control', 'no-cache');
        res.send('\uFEFF' + csvContent); // UTF-8 BOM for Excel compatibility
    } catch (error) {
        console.error('UDISE CSV Export error:', error);
        res.status(500).json({ message: 'Failed to export UDISE CSV', error: error.message });
    }
};

exports.getAllStudents = async (req, res) => {
    try {
        const { sequelize } = require('../config/database');
        await sequelize.query("ALTER TABLE students ADD COLUMN udise_data TEXT NULL;").catch(err => {
            // Column already exists or other database ignorable error
        });
    } catch (err) { }

    try {
        const { school_id, role } = req.user;
        const { class_id, section_id, gender, category, religion, blood_group, student_type, session_id, selection_type, lean } = req.query;
        let whereClause = {};

        if (role === 'school_admin' || role === 'staff' || role === 'teacher') {
            // console.log(`[getAllStudents] User ${req.user.username} (${role}) fetching for school_id: ${school_id}`);
            whereClause.school_id = school_id;
        } else if (role !== 'super_admin' && role !== 'owner') {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        if (gender) whereClause.gender = gender;
        if (category) whereClause.category = category;
        if (religion) whereClause.religion = religion;
        if (blood_group) whereClause.blood_group = blood_group;
        if (selection_type) whereClause.selection_type = selection_type;
        else if (student_type) whereClause.selection_type = student_type;
        if (session_id) whereClause.session_id = parseInt(session_id);

        // lean=true skips the heavy fee subquery (used by filter page)
        const isLean = lean === 'true';

        // Build class include — filter by name if class_id given so master vs school IDs don't matter
        let classInclude = { model: Class, attributes: ['name', 'id'] };
        let sectionInclude = { model: Section, attributes: ['name', 'id'] };

        if (class_id) {
            // Lookup the class name first, then filter by name across all classes
            const classRecord = await Class.findByPk(parseInt(class_id), { attributes: ['name'] });
            if (classRecord) {
                classInclude = {
                    model: Class,
                    attributes: ['name', 'id'],
                    where: { name: classRecord.name },
                    required: true
                };
            } else {
                // class_id not found — return empty
                return res.json([]);
            }
        }

        if (section_id) {
            const sectionRecord = await Section.findByPk(parseInt(section_id), { attributes: ['name'] });
            if (sectionRecord) {
                sectionInclude = {
                    model: Section,
                    attributes: ['name', 'id'],
                    where: { name: sectionRecord.name },
                    required: true
                };
            } else {
                return res.json([]);
            }
        }

        const queryOptions = {
            where: whereClause,
            include: [
                classInclude,
                sectionInclude,
                { model: Session, attributes: ['id', 'session_code'] },
                { model: School, attributes: ['name'] },
                { model: TransportRoute, as: 'transportRoute', attributes: ['id', 'name', 'monthly_fee', 'stops'] }
            ],
            order: [['createdAt', 'DESC']]
        };

        if (!isLean) {
            queryOptions.attributes = {
                include: [
                    [
                        Sequelize.literal(`(
                            COALESCE((
                                SELECT SUM(fm.amount * 12)
                                FROM fee_masters AS fm
                                WHERE fm.class_id = Student.class_id 
                                AND fm.school_id = Student.school_id
                                AND (fm.session_id = Student.session_id OR Student.session_id IS NULL)
                            ), 0) - 
                            COALESCE((
                                SELECT SUM(fp.amount_paid + fp.discount_amount)
                                FROM fee_payments AS fp
                                WHERE fp.student_id = Student.id
                            ), 0)
                        )`),
                        'total_due'
                    ]
                ]
            };
        }

        if (role === 'owner' || role === 'super_admin' || role === 'school_admin') {
            queryOptions.paranoid = false; // Include soft-deleted records
        } else {
            // Redundant because default paranoid is true, but explicit for clarity or extra safety
            // whereClause.deletedAt = null;
        }

        const students = await Student.findAll(queryOptions);

        res.json(students);
    } catch (error) {
        console.error('Get students error:', error);
        res.status(500).json({ message: 'Failed to fetch students', error: error.message, stack: error.stack });
    }
};

exports.getStudentById = async (req, res) => {
    try {
        const { id } = req.params;
        const { school_id, role } = req.user;

        const queryOptions = {
            where: { id },
            include: [
                { model: Class, attributes: ['name'] },
                { model: Section, attributes: ['name'] },
                { model: Session, attributes: ['id', 'session_code', 'status'] },
                { model: TransportRoute, as: 'transportRoute', attributes: ['id', 'name', 'monthly_fee', 'stops'] }
            ]
        };

        if (role === 'owner' || role === 'super_admin' || role === 'school_admin') {
            queryOptions.paranoid = false;
        }

        const student = await Student.findOne(queryOptions);

        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        // Check authorization
        if ((role === 'school_admin' || role === 'staff' || role === 'teacher') && parseInt(student.school_id) !== parseInt(school_id)) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        res.json(student);
    } catch (error) {
        console.error('Get student by id error:', error);
        res.status(500).json({ message: 'Failed to fetch student details', error: error.message });
    }
};

exports.createStudent = async (req, res) => {
    try {
        const { school_id, role } = req.user;
        const studentData = req.body;

        // Auto-assign school_id if restricted role
        if (role === 'school_admin' || role === 'staff' || role === 'teacher') {
            studentData.school_id = school_id;
        }

        if (!studentData.school_id) {
            return res.status(400).json({ message: 'School ID is required' });
        }

        const schoolInfo = await School.findByPk(studentData.school_id);
        if (schoolInfo && schoolInfo.student_limit) {
            const currentStudentCount = await Student.count({ where: { school_id: studentData.school_id } });
            if (currentStudentCount >= schoolInfo.student_limit) {
                return res.status(400).json({ message: `Student limit (${schoolInfo.student_limit}) reached for this school.` });
            }
        }

        // Sanitize empty strings to null for IDs and Unique fields
        if (studentData.class_id === '') studentData.class_id = null;
        if (studentData.section_id === '') studentData.section_id = null;
        if (studentData.username === '') studentData.username = null;
        if (studentData.parent_username === '') studentData.parent_username = null;
        if (studentData.admission_number === '') studentData.admission_number = null;
        if (studentData.family_id === '') studentData.family_id = null;
        if (studentData.house_id === '') studentData.house_id = null;
        if (studentData.transport_route_id === '') studentData.transport_route_id = null;
        if (studentData.transport_stop_id === '') studentData.transport_stop_id = null;
        if (studentData.session_id === '') studentData.session_id = null;

        if (!studentData.session_id) {
            const activeSession = await Session.findOne({ where: { school_id: studentData.school_id, status: 'active' } });
            if (activeSession) {
                studentData.session_id = activeSession.id;
            }
        }

        studentData.universal_code = await generateUniversalCode(Student, schoolInfo, studentData.school_id);

        const student = await Student.create(studentData);

        // Auto-fix family_id backlink if family_id is provided
        if (studentData.family_id) {
            const familyHead = await Student.findByPk(studentData.family_id);
            if (familyHead && !familyHead.family_id) {
                await familyHead.update({ family_id: familyHead.id });
            }
        }

        // Send Student Admission SMS if enabled
        try {
            if (schoolInfo) {
                const smsCredits = parseInt(schoolInfo.sms_credits !== undefined && schoolInfo.sms_credits !== null ? schoolInfo.sms_credits : 0);
                if (schoolInfo.sms_provider === 'web_and_mobile_app') {
                    console.log(`[studentController] SMS is disabled globally for this school (sms_provider is web_and_mobile_app). Skipping student admission SMS.`);
                } else if (smsCredits <= 0) {
                    console.log(`[studentController] Insufficient SMS Broadcast Credits (${smsCredits}). Skipping student admission SMS.`);
                } else {
                const Setting = require('../models/Setting');
                const notificationsConfigSetting = await Setting.findOne({
                    where: { key: 'sms.notifications_config', scope: 'school', school_id: student.school_id }
                });

                if (notificationsConfigSetting && notificationsConfigSetting.value) {
                    const config = JSON.parse(notificationsConfigSetting.value);
                    const triggerConfig = config.student_admission;

                    if (triggerConfig && triggerConfig.enabled) {
                        const recipientMobile = student.sms_mobile || student.father_mobile || student.mother_mobile;

                        if (recipientMobile) {
                            // Fetch school config to get provider credentials
                            const schoolConfigSetting = await Setting.findOne({
                                where: { key: 'sms.school_config', scope: 'school', school_id: student.school_id }
                            });

                            let gatewayConfig = null;
                            if (schoolConfigSetting && schoolConfigSetting.value) {
                                gatewayConfig = JSON.parse(schoolConfigSetting.value);
                            }

                            // Also fetch global provider config in case school config lacks credentials
                            const globalConfigSetting = await Setting.findOne({
                                where: { key: 'sms.provider_config', scope: 'global' }
                            });
                            let globalConfig = null;
                            if (globalConfigSetting && globalConfigSetting.value) {
                                globalConfig = JSON.parse(globalConfigSetting.value);
                            }

                            const finalUsername = (gatewayConfig && gatewayConfig.username) || (globalConfig && globalConfig.username) || 'durgesh22';
                            const finalApikey = (gatewayConfig && gatewayConfig.apikey) || (globalConfig && globalConfig.apikey) || '401b58b7-0b67-4005-a50d-9cbcb9321277';
                            const finalSendername = (gatewayConfig && gatewayConfig.sendername) || (globalConfig && globalConfig.sendername) || 'ONUPSC';
                            const finalPeid = (gatewayConfig && gatewayConfig.peid) || (globalConfig && globalConfig.peid) || '1701177321319149282';
                            
                            // Resolve the template ID: if the trigger has a custom template ID, use it; otherwise use the gateway's default template ID
                            const finalTemplateid = triggerConfig.templateid || (gatewayConfig && gatewayConfig.templateid) || (globalConfig && globalConfig.templateid) || '1707177339434283426';

                            // Build the message by replacing placeholders
                            let messageText = triggerConfig.message || 'Dear {name}, Welcome to {school}! Your admission is confirmed. Roll No: {roll_no}.';
                            messageText = messageText.replace(/{name}/g, student.name || '');
                            messageText = messageText.replace(/{school}/g, schoolInfo ? schoolInfo.name : '');
                            messageText = messageText.replace(/{roll_no}/g, student.roll_number || '');
                            messageText = messageText.replace(/{date}/g, student.admission_date ? new Date(student.admission_date).toLocaleDateString() : new Date().toLocaleDateString());

                            // Dispatch via MessageIndia gateway URL
                            const queryParams = new URLSearchParams();
                            queryParams.set('username', finalUsername);
                            queryParams.set('apikey', finalApikey);
                            queryParams.set('message', messageText);
                            queryParams.set('sendername', finalSendername);
                            queryParams.set('smstype', 'TRANS');
                            queryParams.set('numbers', recipientMobile);
                            queryParams.set('peid', finalPeid);
                            queryParams.set('templateid', finalTemplateid);

                            const targetUrl = `http://sms.messageindia.in/v2/sendSMS?${queryParams.toString().replace(/\+/g, '%20')}`;
                            console.log(`[studentController] Triggering Student Admission SMS to ${recipientMobile}. URL: ${targetUrl}`);
                            
                            const smsRes = await fetch(targetUrl);
                            const smsResText = await smsRes.text();
                            console.log(`[studentController] SMS Gateway Response:`, smsResText);
                        } else {
                            console.log(`[studentController] Student Admission SMS trigger enabled, but student has no mobile numbers.`);
                        }
                    }
                }
            }
        }
        } catch (smsError) {
            console.error('[studentController] Failed to send Student Admission SMS:', smsError);
        }

        invalidateStudentCache(school_id);
        res.status(201).json({ message: 'Student created successfully', student });
    } catch (error) {
        console.error('Create student error:', error);
        if (error.name === 'SequelizeValidationError' || error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).json({
                message: 'Validation error',
                errors: error.errors.map(e => e.message)
            });
        }
        res.status(500).json({ message: 'Failed to create student', error: error.message });
    }
};

exports.updateStudent = async (req, res) => {
    try {
        const { id } = req.params;
        const { school_id, role } = req.user;
        const updateData = req.body;

        // Sanitize empty strings to null for IDs and Unique fields
        if (updateData.class_id === '') updateData.class_id = null;
        if (updateData.section_id === '') updateData.section_id = null;
        if (updateData.username === '') updateData.username = null;
        if (updateData.parent_username === '') updateData.parent_username = null;
        if (updateData.admission_number === '') updateData.admission_number = null;
        if (updateData.family_id === '') updateData.family_id = null;
        if (updateData.house_id === '') updateData.house_id = null;
        if (updateData.transport_route_id === '') updateData.transport_route_id = null;
        if (updateData.transport_stop_id === '') updateData.transport_stop_id = null;
        if (updateData.session_id === '') updateData.session_id = null;

        // Prevent updating unique fields to current values if that causes issues, or generally just handle it.
        // If username is not actually changing, we can remove it, but Sequelize usually handles "no change" fine.
        // The issue is likely sending '' for nullable integer fields or unique string fields.

        const queryOptions = {};
        if (role === 'owner' || role === 'super_admin' || role === 'school_admin') {
            queryOptions.paranoid = false;
        }

        const student = await Student.findByPk(id, queryOptions);
        if (!student) return res.status(404).json({ message: 'Student not found' });

        // Authorization logic
        if (role === 'student' || role === 'parent') {
            // Students/parents can only update their own record
            if (parseInt(id) !== req.user.id) {
                return res.status(403).json({ message: 'Unauthorized: You can only update your own profile' });
            }
            // Restrict fields - Students/Parents can only update specific profile/family fields
            const allowedFields = [
                'father_name', 'mother_name', 'father_mobile', 'mother_mobile', 'sms_mobile',
                'father_occupation', 'mother_occupation', 'father_qualification', 'mother_qualification',
                'father_aadhar', 'mother_aadhar', 'username', 'password', 'parent_username', 'parent_password', 'email', 'phone',
                'address', 'city', 'state', 'pincode', 'aadhar_card', 'photo'
            ];

            // Filter updateData
            Object.keys(updateData).forEach(key => {
                if (!allowedFields.includes(key)) {
                    delete updateData[key];
                }
            });

            // Hash password if provided
            const bcrypt = require('bcryptjs');
            if (updateData.password && !updateData.password.startsWith('$2')) {
                updateData.password = await bcrypt.hash(updateData.password, 10);
            }
            // Hash parent password if provided
            if (updateData.parent_password && !updateData.parent_password.startsWith('$2')) {
                updateData.parent_password = await bcrypt.hash(updateData.parent_password, 10);
            }
        } else if ((role === 'school_admin' || role === 'staff' || role === 'teacher') && parseInt(student.school_id) !== parseInt(school_id)) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        if (updateData.restore && (role === 'owner' || role === 'super_admin' || role === 'school_admin')) {
            await student.restore();
        }

        await student.update(updateData);

        // Auto-fix family_id backlink if family_id is provided
        if (updateData.family_id) {
            const familyHead = await Student.findByPk(updateData.family_id);
            if (familyHead && !familyHead.family_id) {
                await familyHead.update({ family_id: familyHead.id });
            }
        }

        invalidateStudentCache(student.school_id);
        res.json({ message: 'Student updated successfully', student });
    } catch (error) {
        console.error('Update student error:', error);
        res.status(500).json({ message: 'Failed to update student', error: error.message });
    }
};

exports.deleteStudent = async (req, res) => {
    try {
        const { id } = req.params;
        const { force } = req.query;
        const { school_id, role } = req.user;

        const queryOptions = {};
        if (force === 'true') {
            queryOptions.paranoid = false;
        }

        const student = await Student.findByPk(id, queryOptions);
        if (!student) return res.status(404).json({ message: 'Student not found' });

        if ((role === 'school_admin' || role === 'staff' || role === 'teacher') && parseInt(student.school_id) !== parseInt(school_id)) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        await student.destroy({ force: force === 'true' });
        invalidateStudentCache(school_id);
        res.json({ message: force === 'true' ? 'Student permanently deleted' : 'Student deleted successfully' });
    } catch (error) {
        console.error('Delete student error:', error);
        res.status(500).json({ message: 'Failed to delete student' });
    }
};

exports.searchStudents = async (req, res) => {
    try {
        const { school_id } = req.user;
        const { query } = req.query;

        if (!query) return res.status(400).json({ message: 'Search query is required' });

        const { Op } = require('sequelize');
        const students = await Student.findAll({
            where: {
                school_id,
                [Op.or]: [
                    { name: { [Op.like]: `%${query}%` } },
                    { admission_number: { [Op.like]: `%${query}%` } },
                    { father_mobile: { [Op.like]: `%${query}%` } },
                    { scholar_no: { [Op.like]: `%${query}%` } }
                ]
            },
            limit: 10,
            attributes: ['id', 'name', 'admission_number', 'father_name', 'father_mobile', 'family_id', 'parent_username', 'parent_password', 'address', 'city', 'pincode']
        });

        res.json(students);
    } catch (error) {
        console.error('Search students error:', error);
        res.status(500).json({ message: 'Failed to search students' });
    }
};

exports.getSiblings = async (req, res) => {
    try {
        const { id } = req.params;
        const student = await Student.findByPk(id);
        if (!student || !student.family_id) {
            return res.json([]);
        }

        const { Op } = require('sequelize');
        const siblings = await Student.findAll({
            where: {
                family_id: student.family_id,
                id: { [Op.ne]: id }
            },
            include: [
                { model: Class, attributes: ['name'] },
                { model: Section, attributes: ['name'] },
                { model: TransportRoute, as: 'transportRoute', attributes: ['id', 'name', 'monthly_fee', 'stops'] }
            ]
        });

        res.json(siblings);
    } catch (error) {
        console.error('Get siblings error:', error);
        res.status(500).json({ message: 'Failed to fetch siblings' });
    }
};

exports.bulkImport = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
    }

    const { school_id, role } = req.user;
    const results = [];
    const errors = [];
    let successCount = 0;

    try {
        // Fetch Master Data for Mapping (Including global master classes with school_id 1)
        const classes = await Class.findAll({ where: { school_id: [school_id, 1] } });
        const classIds = classes.map(c => c.id);
        const sections = await Section.findAll({ where: { class_id: classIds } });
        const activeSession = await Session.findOne({ where: { school_id, status: 'active' } });
        const activeSessionId = activeSession ? activeSession.id : null;

        // Fetch all students (including soft deleted) to prevent globally unique field clashes
        const existingStudentsForSchool = await Student.findAll({ where: { school_id }, attributes: ['admission_number'] });
        const existingAdmissions = new Set(existingStudentsForSchool.map(s => s.admission_number));

        const existingAllUsernames = await Student.findAll({ paranoid: false, attributes: ['username'] });
        const existingGlobalUsernames = new Set(existingAllUsernames.map(s => s.username).filter(u => u));

        const schoolInfo = await School.findByPk(school_id);
        const currentStudentCount = await Student.count({ where: { school_id } });
        let availableSlots = Infinity;
        if (schoolInfo && schoolInfo.student_limit) {
            availableSlots = schoolInfo.student_limit - currentStudentCount;
            if (availableSlots <= 0) {
                return res.status(400).json({ message: `Student limit (${schoolInfo.student_limit}) reached for this school.` });
            }
        }

        // Create a map for faster lookup
        const classMap = {}; // name -> id
        classes.forEach(c => {
            const key = c.name.trim().toLowerCase();
            // Prioritize custom school classes over global master classes (ID 1) if duplicate
            if (!classMap[key] || c.school_id === school_id) {
                classMap[key] = c.id;
            }
        });

        const sectionMap = {}; // className_sectionName -> { class_id, section_id }
        sections.forEach(s => {
            const cls = classes.find(c => c.id === s.class_id);
            if (cls) {
                const key = `${cls.name.trim().toLowerCase()}_${s.name.trim().toLowerCase()}`;
                if (!sectionMap[key] || cls.school_id === school_id) {
                    sectionMap[key] = {
                        class_id: s.class_id,
                        section_id: s.id
                    };
                }
            }
        });

        const stream = Readable.from(req.file.buffer.toString());

        stream
            .pipe(csv({
                mapHeaders: ({ header }) => header.trim().toLowerCase().replace(/[\s\t]+/g, '_')
            }))
            .on('data', (data) => {
                // Skip completely empty rows
                const hasData = Object.values(data).some(val => val !== undefined && val !== null && val.toString().trim() !== '');
                if (hasData) {
                    results.push(data);
                }
            })
            .on('end', async () => {
                for (const row of results) {
                    try {
                        if (successCount >= availableSlots) {
                            errors.push({ row, error: `Student limit (${schoolInfo.student_limit}) reached.` });
                            break;
                        }

                        console.log("Processing Row:", JSON.stringify(row));

                        // Robustly extract fields
                        const rawName = row.name || row.student_name || row.full_name;
                        const rawAdmissionNo = row.admission_number || row.admission_no || row.admin_no || row.adm_no;
                        const rawClassName = row.class_name || row.class;
                        const rawSectionName = row.section_name || row.section;
                        // Basic Validation
                        if (!rawName || !rawAdmissionNo || !rawClassName || !rawSectionName) {
                            errors.push({ row, error: 'Missing required fields (Name, Admission No, Class, Section)' });
                            continue;
                        }

                        // Duplicate Check
                        if (existingAdmissions.has(rawAdmissionNo)) {
                            errors.push({ row, error: `Duplicate Admission Number: ${rawAdmissionNo}` });
                            continue;
                        }

                        const mappedClassId = classMap[rawClassName.toString().trim().toLowerCase()];
                        if (!mappedClassId) {
                            errors.push({ row, error: `Class not found: ${rawClassName}` });
                            continue;
                        }

                        const sectionData = sectionMap[`${rawClassName.toString().trim().toLowerCase()}_${rawSectionName.toString().trim().toLowerCase()}`];
                        if (!sectionData) {
                            errors.push({ row, error: `Section not found: ${rawSectionName} in Class ${rawClassName}` });
                            continue;
                        }

                        const classId = sectionData.class_id;
                        const sectionId = sectionData.section_id;

                        const parseDate = (dateStr) => {
                            if (!dateStr) return null;
                            const str = dateStr.toString().trim();
                            if (!str) return null;
                            let d = new Date(str);
                            if (!isNaN(d.getTime())) return d;
                            // Attempt DD-MM-YYYY or DD/MM/YYYY
                            const parts = str.split(/[-/]/);
                            if (parts.length === 3) {
                                d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
                                if (!isNaN(d.getTime())) return d;
                            }
                            return null;
                        };

                        // Prepare Student Object
                        let finalUsername = row.username || rawAdmissionNo;
                        let usernameCounter = 1;
                        while (existingGlobalUsernames.has(finalUsername)) {
                            finalUsername = `${row.username || rawAdmissionNo}${usernameCounter}`;
                            usernameCounter++;
                        }
                        existingGlobalUsernames.add(finalUsername);

                        const studentData = {
                            school_id,
                            name: rawName,
                            name_hindi: row.name_hindi || null,
                            admission_number: rawAdmissionNo,
                            scholar_no: row.scholar_no || rawAdmissionNo,
                            roll_number: row.roll_number || null,
                            class_id: classId,
                            section_id: sectionId,
                            session_id: row.session_id ? parseInt(row.session_id) : activeSessionId,
                            gender: row.gender ? row.gender.toString().trim().toLowerCase() : 'male',
                            date_of_birth: parseDate(row.dob || row.date_of_birth),
                            admission_date: parseDate(row.admission_date) || new Date(),

                            // Additional Personal Details
                            religion: row.religion || null,
                            caste: row.caste || null,
                            category: row.category || null,
                            blood_group: row.blood_group || null,
                            mother_tongue: row.mother_tongue || null,
                            is_handicapped: (row.is_handicapped && row.is_handicapped.toString().trim().toLowerCase()) === 'true' || row.is_handicapped === 'yes' || row.is_handicapped === '1',
                            height: row.height || null,
                            weight: row.weight || null,
                            selection_type: row.selection_type || null,
                            medium: row.medium || null,
                            pen_id: row.pen_id || null,
                            apaar_id: row.apaar_id || null,
                            aadhar_card: row.aadhar_card || null, // Assuming mapped if exists in CSV, or added now

                            // Family Details
                            father_name: row.father_name,
                            mother_name: row.mother_name,
                            father_name_hindi: row.father_name_hindi || null,
                            mother_name_hindi: row.mother_name_hindi || null,
                            father_qualification: row.father_qualification || null,
                            mother_qualification: row.mother_qualification || null,
                            father_occupation: row.father_occupation || null,
                            mother_occupation: row.mother_occupation || null,
                            father_mobile: row.father_mobile,
                            mother_mobile: row.mother_mobile,
                            sms_mobile: row.sms_mobile || row.father_mobile,
                            father_aadhar: row.father_aadhar || null,
                            mother_aadhar: row.mother_aadhar || null,
                            guardian_name: row.guardian_name || null,
                            guardian_phone: row.guardian_phone || null,
                            guardian_relation: row.guardian_relation || null,
                            family_id: row.family_id || null,

                            // Address & Contact
                            address: row.address,
                            city: row.city,
                            state: row.state,
                            district: row.district || null,
                            country: row.country || 'India',
                            pincode: row.pincode,
                            email: row.email || null,
                            phone: row.phone || null,

                            // Transport
                            transport_route_id: row.transport_route_id ? parseInt(row.transport_route_id) : null,
                            transport_stop_id: (row.transport_stop_id !== undefined && row.transport_stop_id !== null && row.transport_stop_id !== '') ? parseInt(row.transport_stop_id) : null,

                            // System / Login
                            username: finalUsername,
                            password: row.password ? await bcrypt.hash(row.password.toString(), 10) : await bcrypt.hash(rawAdmissionNo.toString(), 10),
                            parent_username: row.parent_username || ('P' + rawAdmissionNo),
                            parent_password: row.parent_password ? await bcrypt.hash(row.parent_password.toString(), 10) : await bcrypt.hash(('P' + rawAdmissionNo).toString(), 10),

                            // Photos
                            photo: row.photo || row.photo_url || null,
                            father_photo: row.father_photo || null,
                            mother_photo: row.mother_photo || null,

                            status: row.status ? row.status.toString().trim().toLowerCase() : 'active',
                            house_id: row.house_id ? parseInt(row.house_id) : null,
                            admitted_class_id: row.admitted_class_id ? parseInt(row.admitted_class_id) : null,

                            // Generate a globally unique universal code for every imported student
                            universal_code: await generateUniversalCode(Student, schoolInfo, school_id)
                        };

                        await Student.create(studentData);
                        existingAdmissions.add(rawAdmissionNo); // Update set to prevent duplicates within same file
                        successCount++;

                    } catch (err) {
                        let errorMessage = err.message;
                        if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
                            errorMessage = err.errors.map(e => e.message).join(', ');
                        }
                        if (errors.length === 0) {
                            require('fs').writeFileSync('d:\\Demo-testing-project\\both\\sms\\school-api\\import_error_log.txt', `ERR: ${errorMessage}\nROW: ${JSON.stringify(row)}`);
                        }
                        console.error("Row Import Failed:", errorMessage, "| Row Details:", JSON.stringify(row));
                        errors.push({ row, error: errorMessage });
                    }
                }

                require('fs').writeFileSync('d:\\Demo-testing-project\\both\\sms\\school-api\\import_error_log.txt', JSON.stringify({ results: results.length, errors }, null, 2));
                res.json({
                    message: 'Import processed',
                    total: results.length,
                    success: successCount,
                    failed: errors.length,
                    errors: errors
                });
                invalidateStudentCache(school_id);
            });

    } catch (error) {
        console.error('Bulk import error:', error);
        res.status(500).json({ message: 'Failed to process import', error: error.message });
    }
};

exports.bulkImportPhotos = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: 'No zip file uploaded' });
    }

    const { school_id } = req.user;
    const uploadDir = path.join(__dirname, '../upload');
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
    }

    const results = {
        total: 0,
        success: 0,
        failed: 0,
        errors: []
    };

    try {
        let AdmZip;
        try {
            AdmZip = require('adm-zip');
        } catch (e) {
            return res.status(500).json({ message: 'Server missing "adm-zip" dependency. Please install it via "npm install adm-zip"' });
        }

        const zip = new AdmZip(req.file.buffer);
        const zipEntries = zip.getEntries();
        results.total = zipEntries.length;

        // Fetch all students for this school to minimize DB queries
        const students = await Student.findAll({
            where: { school_id },
            attributes: ['id', 'admission_number', 'scholar_no']
        });

        const studentMap = {}; // admission_number -> student
        students.forEach(s => {
            if (s.admission_number) studentMap[s.admission_number.toLowerCase()] = s;
        });

        for (const entry of zipEntries) {
            if (entry.isDirectory || entry.entryName.startsWith('__MACOSX') || entry.entryName.includes('.DS_Store')) {
                results.total--; // Don't count system files
                continue;
            }

            const fileName = entry.entryName.split('/').pop(); // Handle folders inside zip
            const nameWithoutExt = path.parse(fileName).name;
            const ext = path.parse(fileName).ext.toLowerCase();

            if (!['.jpg', '.jpeg', '.png', '.webp', '.avif'].includes(ext)) {
                results.failed++;
                results.errors.push({ file: fileName, error: 'Invalid file type' });
                continue;
            }

            // Match Student
            // Try matching admission number
            const student = studentMap[nameWithoutExt.toLowerCase()];

            if (student) {
                // Save File
                const timestamp = Date.now();
                const cleanFileName = `${nameWithoutExt}_${timestamp}${ext}`;
                const filePath = path.join(uploadDir, cleanFileName);

                fs.writeFileSync(filePath, entry.getData());

                // Update DB
                const protocol = req.protocol;
                const host = req.get('host');
                // Use relative path or serve static
                const photoUrl = `${protocol}://${host}/uploads/${cleanFileName}`;

                await student.update({ photo: photoUrl });
                results.success++;
            } else {
                results.failed++;
                results.errors.push({ file: fileName, error: 'Student not found (filenames must match Admission Number)' });
            }
        }

        res.json({
            message: 'Bulk photo upload processed',
            ...results
        });

        invalidateStudentCache(school_id);

    } catch (error) {
        console.error('Bulk photo import error:', error);
        res.status(500).json({ message: 'Failed to process zip file', error: error.message });
    }
};

/**
 * Backfill universal codes for ALL students that are missing one.
 * Owner/super_admin: all schools globally (or scoped with ?school_id=N).
 * School_admin: their own school only.
 */
exports.backfillUniversalCodes = async (req, res) => {
    try {
        const { role, school_id: userSchoolId } = req.user;
        const { school_id: querySchoolId } = req.query;
        const { Op } = require('sequelize');

        let whereClause = {
            [Op.or]: [
                { universal_code: null },
                { universal_code: '' }
            ]
        };

        if (role === 'school_admin') {
            whereClause.school_id = userSchoolId;
        } else if (querySchoolId) {
            whereClause.school_id = querySchoolId;
        }

        const students = await Student.findAll({
            where: whereClause,
            attributes: ['id', 'school_id'],
            paranoid: false,
            order: [['id', 'ASC']]
        });

        if (students.length === 0) {
            return res.json({ message: 'All students already have a Universal Code.', generated: 0 });
        }

        // Cache school lookups to avoid repeated DB hits
        const schoolCache = {};
        const getSchool = async (sid) => {
            if (!schoolCache[sid]) schoolCache[sid] = await School.findByPk(sid);
            return schoolCache[sid];
        };

        let generated = 0;
        let failed = 0;

        for (const student of students) {
            try {
                const schoolInfo = await getSchool(student.school_id);
                const code = await generateUniversalCode(Student, schoolInfo, student.school_id);
                await Student.update(
                    { universal_code: code },
                    { where: { id: student.id }, paranoid: false }
                );
                generated++;
            } catch (err) {
                console.error(`Backfill failed for student ${student.id}:`, err.message);
                failed++;
            }
        }

        // Invalidate all student caches
        const allKeys = cache.keys().filter(k => k.startsWith('students_'));
        if (allKeys.length > 0) cache.del(allKeys);

        res.json({
            message: `Backfilled ${generated} Universal Code(s).${failed > 0 ? ` ${failed} failed.` : ''}`,
            generated,
            failed,
            total: students.length
        });
    } catch (error) {
        console.error('Backfill universal codes error:', error);
        res.status(500).json({ message: 'Failed to backfill universal codes', error: error.message });
    }
};
/**
 * POST /students/promote
 * Batch promote students to a new session, class, and optionally section.
 */
exports.promoteStudents = async (req, res) => {
    try {
        const { student_ids, to_session_id, to_class_id, to_section_id } = req.body;
        const { school_id, role } = req.user;

        if (!student_ids || !Array.isArray(student_ids) || student_ids.length === 0) {
            return res.status(400).json({ message: 'No students selected for promotion' });
        }
        if (!to_session_id) {
            return res.status(400).json({ message: 'Target session is required' });
        }

        const updateData = { session_id: to_session_id };
        if (to_class_id) updateData.class_id = to_class_id;
        if (to_section_id) updateData.section_id = to_section_id;

        // Verify ownership/permission for each student if not owner/admin
        // For efficiency, we'll do a batch update with a where clause that includes school_id
        const where = {
            id: student_ids
        };

        if (role !== 'owner' && role !== 'super_admin') {
            where.school_id = school_id;
        }

        const [affectedCount] = await Student.update(updateData, { where });

        invalidateStudentCache(school_id);

        res.json({
            message: `Successfully promoted ${affectedCount} students.`,
            affectedCount
        });
    } catch (error) {
        console.error('Promote students error:', error);
        res.status(500).json({ message: 'Failed to promote students', error: error.message });
    }
};
