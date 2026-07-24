const crypto = require('crypto');
const SmsApiKey = require('../models/SmsApiKey');
const Setting = require('../models/Setting');
const { sequelize } = require('../config/database');

let smsApiKeysTableEnsured = false;
const ensureSmsApiKeysSchoolId = async () => {
    if (smsApiKeysTableEnsured) return;
    try {
        const [results] = await sequelize.query(`
            SHOW COLUMNS FROM sms_api_keys LIKE 'school_id';
        `);
        if (results.length === 0) {
            await sequelize.query(`
                ALTER TABLE sms_api_keys ADD COLUMN school_id INT NULL AFTER ip;
            `);
            console.log('[smsController] Column school_id added to sms_api_keys table.');
        }
        smsApiKeysTableEnsured = true;
    } catch (err) {
        console.error('[smsController] ensureSmsApiKeysSchoolId error:', err.message);
    }
};

// Helper to get client IP
const getClientIp = (req) => {
    let ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    if (ip.includes(',')) {
        ip = ip.split(',')[0];
    }
    // Clean IPv6 prefix for localhost/IPv4 mapping
    if (ip.startsWith('::ffff:')) {
        ip = ip.substring(7);
    }
    if (ip === '::1') {
        ip = '127.0.0.1';
    }
    return ip.trim();
};

// Check if requester IP matches whitelisted IP
const isIpWhitelisted = (clientIp, whitelist) => {
    if (!whitelist || whitelist === '*') return true;
    const allowedIps = whitelist.split(',').map(item => item.trim());
    return allowedIps.includes(clientIp);
};

// Retrieve SMS provider settings (defaults to values from prompt)
const getProviderConfig = async () => {
    try {
        const configSetting = await Setting.findOne({
            where: { key: 'sms.provider_config', scope: 'global' }
        });
        if (configSetting && configSetting.value) {
            return JSON.parse(configSetting.value);
        }
    } catch (e) {
        console.error('Error fetching SMS provider config:', e);
    }
    return {
        username: 'durgesh22',
        apikey: '401b58b7-0b67-4005-a50d-9cbcb9321277',
        sendername: 'XYZ',
        peid: 'XXXXXX',
        templateid: 'XXXXXX'
    };
};

const getSchoolProviderConfig = async (schoolId) => {
    try {
        const configSetting = await Setting.findOne({
            where: { key: 'sms.school_config', scope: 'school', school_id: schoolId }
        });
        if (configSetting && configSetting.value) {
            return JSON.parse(configSetting.value);
        }
    } catch (e) {
        console.error('Error fetching school SMS config:', e);
    }
    return null;
};

// ----------------------------------------------------
// Admin CRUD API
// ----------------------------------------------------

exports.getKeys = async (req, res) => {
    try {
        await ensureSmsApiKeysSchoolId();
        const { role, school_id } = req.user;
        const whereClause = {};
        if (role === 'school_admin') {
            whereClause.school_id = school_id;
        } else {
            if (req.query.school_id) {
                whereClause.school_id = req.query.school_id;
            }
        }
        const keys = await SmsApiKey.findAll({
            where: whereClause,
            order: [['created_at', 'DESC']]
        });
        return res.status(200).json(keys);
    } catch (error) {
        console.error('Error in getKeys:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.createKey = async (req, res) => {
    try {
        await ensureSmsApiKeysSchoolId();
        const { ip } = req.body;
        const { role, school_id } = req.user;
        const newKey = crypto.randomUUID();
        
        const createData = {
            apiKey: newKey,
            ip: ip || '*'
        };
        
        if (role === 'school_admin') {
            createData.school_id = school_id;
        } else if (req.body.school_id) {
            createData.school_id = req.body.school_id;
        }

        const apiKeyRecord = await SmsApiKey.create(createData);
        return res.status(201).json(apiKeyRecord);
    } catch (error) {
        console.error('Error in createKey:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.deleteKey = async (req, res) => {
    try {
        await ensureSmsApiKeysSchoolId();
        const { id } = req.params;
        const { role, school_id } = req.user;
        
        const whereClause = { id };
        if (role === 'school_admin') {
            whereClause.school_id = school_id;
        }

        const deleted = await SmsApiKey.destroy({ where: whereClause });
        if (!deleted) {
            return res.status(404).json({ message: 'API key not found' });
        }
        return res.status(200).json({ message: 'API key deleted successfully' });
    } catch (error) {
        console.error('Error in deleteKey:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.getConfig = async (req, res) => {
    try {
        const config = await getProviderConfig();
        return res.status(200).json(config);
    } catch (error) {
        console.error('Error in getConfig:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.saveConfig = async (req, res) => {
    try {
        const { username, apikey, sendername, peid, templateid } = req.body;
        const value = JSON.stringify({ username, apikey, sendername, peid, templateid });

        const [setting, created] = await Setting.findOrCreate({
            where: { key: 'sms.provider_config', scope: 'global' },
            defaults: { value }
        });

        if (!created) {
            await setting.update({ value });
        }

        return res.status(200).json({ message: 'SMS Configuration saved successfully', config: { username, apikey, sendername, peid, templateid } });
    } catch (error) {
        console.error('Error in saveConfig:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// ----------------------------------------------------
// Public Gateway Middleware & Endpoints
// ----------------------------------------------------

const validateGatewayAccess = async (req, res) => {
    await ensureSmsApiKeysSchoolId();
    const apikey = req.query.apikey || req.body.apikey;
    if (!apikey) {
        res.status(401).json({ message: 'API Key is required' });
        return null;
    }

    const keyRecord = await SmsApiKey.findOne({ where: { apiKey: apikey } });
    if (!keyRecord) {
        res.status(401).json({ message: 'Invalid API Key' });
        return null;
    }

    const clientIp = getClientIp(req);
    if (!isIpWhitelisted(clientIp, keyRecord.ip)) {
        res.status(403).json({ message: `Access denied from IP: ${clientIp}` });
        return null;
    }

    return keyRecord;
};

// GET /api/sms/v2/sendSMS
exports.gatewaySendSMS = async (req, res) => {
    try {
        const authorized = await validateGatewayAccess(req, res);
        if (!authorized) return;

        if (authorized.school_id) {
            const School = require('../models/School');
            const school = await School.findByPk(authorized.school_id);
            if (school) {
                if (school.sms_provider === 'web_and_mobile_app') {
                    return res.status(403).json({ message: 'SMS Gateway is disabled globally for this school' });
                }
                const smsCredits = parseInt(school.sms_credits !== undefined && school.sms_credits !== null ? school.sms_credits : 0);
                if (smsCredits <= 0) {
                    return res.status(403).json({ message: 'Insufficient SMS Broadcast Credits. Please purchase more credits.' });
                }
            }
        }

        const { message, sendername, smstype, numbers, peid, templateid, scheduled } = req.query;

        if (!message || !numbers) {
            return res.status(400).json({ message: 'Parameters message and numbers are required' });
        }

        const config = await getProviderConfig();
        
        let schoolConfig = null;
        if (authorized.school_id) {
            schoolConfig = await getSchoolProviderConfig(authorized.school_id);
        }

        // Construct messageindia URL
        const queryParams = new URLSearchParams();
        const finalUsername = (schoolConfig && schoolConfig.username) || config.username;
        queryParams.set('username', finalUsername);
        const finalApikey = (schoolConfig && schoolConfig.apikey) || config.apikey;
        queryParams.set('apikey', finalApikey);
        queryParams.set('message', message);
        
        const finalSendername = sendername || (schoolConfig && schoolConfig.sendername) || config.sendername;
        const finalSmstype = smstype || (schoolConfig && schoolConfig.smstype) || 'TRANS';
        const finalPeid = peid || (schoolConfig && schoolConfig.peid) || config.peid;
        const finalTemplateid = templateid || (schoolConfig && schoolConfig.templateid) || config.templateid;

        queryParams.set('sendername', finalSendername);
        queryParams.set('smstype', finalSmstype);
        queryParams.set('numbers', numbers);
        queryParams.set('peid', finalPeid);
        queryParams.set('templateid', finalTemplateid);

        if (scheduled) {
            queryParams.set('scheduled', scheduled);
        }

        // URLSearchParams toString() encodes spaces as '+'. Replace them with '%20' for legacy SMS gateways.
        const targetUrl = `http://sms.messageindia.in/v2/sendSMS?${queryParams.toString().replace(/\+/g, '%20')}`;

        console.log(`Forwarding SMS call to MessageIndia: http://sms.messageindia.in/v2/sendSMS`);
        
        const response = await fetch(targetUrl);
        const responseText = await response.text();

        return res.status(response.status).send(responseText);
    } catch (error) {
        console.error('Error in gatewaySendSMS:', error);
        return res.status(500).json({ message: 'Error calling SMS gateway', error: error.message });
    }
};

// GET /api/sms/sendSMSByGroupname
exports.gatewaySendSMSByGroupname = async (req, res) => {
    try {
        const authorized = await validateGatewayAccess(req, res);
        if (!authorized) return;

        if (authorized.school_id) {
            const School = require('../models/School');
            const school = await School.findByPk(authorized.school_id);
            if (school) {
                if (school.sms_provider === 'web_and_mobile_app') {
                    return res.status(403).json({ message: 'SMS Gateway is disabled globally for this school' });
                }
                const smsCredits = parseInt(school.sms_credits !== undefined && school.sms_credits !== null ? school.sms_credits : 0);
                if (smsCredits <= 0) {
                    return res.status(403).json({ message: 'Insufficient SMS Broadcast Credits. Please purchase more credits.' });
                }
            }
        }

        const { message, sendername, gname, smstype } = req.query;

        if (!message || !gname) {
            return res.status(400).json({ message: 'Parameters message and gname are required' });
        }

        const config = await getProviderConfig();
        
        let schoolConfig = null;
        if (authorized.school_id) {
            schoolConfig = await getSchoolProviderConfig(authorized.school_id);
        }

        const queryParams = new URLSearchParams();
        const finalUsername = (schoolConfig && schoolConfig.username) || config.username;
        queryParams.set('username', finalUsername);
        const finalApikey = (schoolConfig && schoolConfig.apikey) || config.apikey;
        queryParams.set('apikey', finalApikey);
        queryParams.set('message', message);
        
        const finalSendername = sendername || (schoolConfig && schoolConfig.sendername) || config.sendername;
        const finalSmstype = smstype || (schoolConfig && schoolConfig.smstype) || 'TRANS';

        queryParams.set('sendername', finalSendername);
        queryParams.set('gname', gname);
        queryParams.set('smstype', finalSmstype);

        // URLSearchParams toString() encodes spaces as '+'. Replace them with '%20' for legacy SMS gateways.
        const targetUrl = `http://sms.messageindia.in/sendSMSByGroupname?${queryParams.toString().replace(/\+/g, '%20')}`;

        console.log(`Forwarding Group SMS call to MessageIndia`);
        const response = await fetch(targetUrl);
        const responseText = await response.text();

        return res.status(response.status).send(responseText);
    } catch (error) {
        console.error('Error in gatewaySendSMSByGroupname:', error);
        return res.status(500).json({ message: 'Error calling SMS gateway', error: error.message });
    }
};

// GET /api/sms/getSMSCredit
exports.gatewayGetSMSCredit = async (req, res) => {
    try {
        const authorized = await validateGatewayAccess(req, res);
        if (!authorized) return;

        const config = await getProviderConfig();
        let schoolConfig = null;
        if (authorized.school_id) {
            schoolConfig = await getSchoolProviderConfig(authorized.school_id);
        }
        const finalApikey = (schoolConfig && schoolConfig.apikey) || config.apikey;

        const targetUrl = new URL('http://sms.messageindia.in/getSMSCredit');
        const finalUsername = (schoolConfig && schoolConfig.username) || config.username;
        targetUrl.searchParams.set('username', finalUsername);
        targetUrl.searchParams.set('apikey', finalApikey);

        console.log(`Forwarding Balance Check to MessageIndia`);
        const response = await fetch(targetUrl.toString());
        const responseText = await response.text();

        return res.status(response.status).send(responseText);
    } catch (error) {
        console.error('Error in gatewayGetSMSCredit:', error);
        return res.status(500).json({ message: 'Error calling SMS gateway', error: error.message });
    }
};

// GET /api/sms/getDLR
exports.gatewayGetDLR = async (req, res) => {
    try {
        const authorized = await validateGatewayAccess(req, res);
        if (!authorized) return;

        const { msgid } = req.query;

        if (!msgid) {
            return res.status(400).json({ message: 'Parameter msgid is required' });
        }

        const config = await getProviderConfig();
        let schoolConfig = null;
        if (authorized.school_id) {
            schoolConfig = await getSchoolProviderConfig(authorized.school_id);
        }
        const finalApikey = (schoolConfig && schoolConfig.apikey) || config.apikey;

        const targetUrl = new URL('http://sms.messageindia.in/getDLR');
        const finalUsername = (schoolConfig && schoolConfig.username) || config.username;
        targetUrl.searchParams.set('username', finalUsername);
        targetUrl.searchParams.set('apikey', finalApikey);
        targetUrl.searchParams.set('msgid', msgid);

        console.log(`Forwarding DLR call to MessageIndia`);
        const response = await fetch(targetUrl.toString());
        const responseText = await response.text();

        return res.status(response.status).send(responseText);
    } catch (error) {
        console.error('Error in gatewayGetDLR:', error);
        return res.status(500).json({ message: 'Error calling SMS gateway', error: error.message });
    }
};

// GET /api/sms/getDLRReport
exports.gatewayGetDLRReport = async (req, res) => {
    try {
        const authorized = await validateGatewayAccess(req, res);
        if (!authorized) return;

        const { from, to, sendername } = req.query;

        if (!from || !to) {
            return res.status(400).json({ message: 'Parameters from and to (yyyy-mm-dd) are required' });
        }

        const config = await getProviderConfig();
        
        let schoolConfig = null;
        if (authorized.school_id) {
            schoolConfig = await getSchoolProviderConfig(authorized.school_id);
        }
        const finalApikey = (schoolConfig && schoolConfig.apikey) || config.apikey;

        const targetUrl = new URL('http://sms.messageindia.in/getDLRReport');
        const finalUsername = (schoolConfig && schoolConfig.username) || config.username;
        targetUrl.searchParams.set('username', finalUsername);
        targetUrl.searchParams.set('apikey', finalApikey);
        targetUrl.searchParams.set('from', from);
        targetUrl.searchParams.set('to', to);
        
        const finalSendername = sendername || (schoolConfig && schoolConfig.sendername) || config.sendername;
        targetUrl.searchParams.set('sendername', finalSendername);

        console.log(`Forwarding Datewise DLR Report call to MessageIndia`);
        const response = await fetch(targetUrl.toString());
        const responseText = await response.text();

        return res.status(response.status).send(responseText);
    } catch (error) {
        console.error('Error in gatewayGetDLRReport:', error);
        return res.status(500).json({ message: 'Error calling SMS gateway', error: error.message });
    }
};

// ----------------------------------------------------
// Authenticated Local SMS Groups and Sending APIs
// ----------------------------------------------------

exports.getGroups = async (req, res) => {
    try {
        const SmsGroup = require('../models/SmsGroup');
        const SmsGroupMember = require('../models/SmsGroupMember');
        const groups = await SmsGroup.findAll({
            include: [{ model: SmsGroupMember, as: 'members', attributes: ['id'] }],
            order: [['created_at', 'DESC']]
        });
        const formatted = groups.map(g => ({
            id: g.id,
            name: g.name,
            description: g.description,
            memberCount: g.members?.length || 0,
            created_at: g.created_at
        }));
        return res.status(200).json(formatted);
    } catch (error) {
        console.error('Error in getGroups:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.createGroup = async (req, res) => {
    try {
        const { name, description } = req.body;
        if (!name) {
            return res.status(400).json({ message: 'Group name is required' });
        }
        const SmsGroup = require('../models/SmsGroup');
        const group = await SmsGroup.create({ name, description });
        return res.status(201).json(group);
    } catch (error) {
        console.error('Error in createGroup:', error);
        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).json({ message: 'Group name must be unique' });
        }
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.deleteGroup = async (req, res) => {
    try {
        const { id } = req.params;
        const SmsGroup = require('../models/SmsGroup');
        const deleted = await SmsGroup.destroy({ where: { id } });
        if (!deleted) {
            return res.status(404).json({ message: 'Group not found' });
        }
        return res.status(200).json({ message: 'Group deleted successfully' });
    } catch (error) {
        console.error('Error in deleteGroup:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.getGroupMembers = async (req, res) => {
    try {
        const { groupId } = req.params;
        const SmsGroupMember = require('../models/SmsGroupMember');
        const members = await SmsGroupMember.findAll({
            where: { group_id: groupId },
            order: [['created_at', 'DESC']]
        });
        return res.status(200).json(members);
    } catch (error) {
        console.error('Error in getGroupMembers:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.addGroupMember = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { name, mobile } = req.body;
        if (!mobile) {
            return res.status(400).json({ message: 'Mobile number is required' });
        }
        const SmsGroupMember = require('../models/SmsGroupMember');
        const member = await SmsGroupMember.create({
            group_id: groupId,
            name,
            mobile
        });
        return res.status(201).json(member);
    } catch (error) {
        console.error('Error in addGroupMember:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.deleteGroupMember = async (req, res) => {
    try {
        const { memberId } = req.params;
        const SmsGroupMember = require('../models/SmsGroupMember');
        const deleted = await SmsGroupMember.destroy({ where: { id: memberId } });
        if (!deleted) {
            return res.status(404).json({ message: 'Member not found' });
        }
        return res.status(200).json({ message: 'Member removed successfully' });
    } catch (error) {
        console.error('Error in deleteGroupMember:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.importContactsToGroup = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { type, schoolId, classId, sectionId } = req.body;
        
        let contacts = [];
        
        if (type === 'teachers') {
            const User = require('../models/User');
            const where = { role: 'teacher' };
            if (schoolId) where.school_id = schoolId;
            const teachers = await User.findAll({ where, attributes: ['name', 'phone'] });
            contacts = teachers.map(t => ({ name: t.name, mobile: t.phone }));
        } else if (type === 'staff') {
            const User = require('../models/User');
            const where = { role: 'staff' };
            if (schoolId) where.school_id = schoolId;
            const staff = await User.findAll({ where, attributes: ['name', 'phone'] });
            contacts = staff.map(s => ({ name: s.name, mobile: s.phone }));
        } else if (type === 'students') {
            const Student = require('../models/Student');
            const where = {};
            if (schoolId) where.school_id = schoolId;
            if (classId) where.class_id = classId;
            if (sectionId) where.section_id = sectionId;
            const students = await Student.findAll({ where, attributes: ['name', 'sms_mobile', 'father_mobile', 'mother_mobile'] });
            contacts = students.map(s => ({
                name: s.name,
                mobile: s.sms_mobile || s.father_mobile || s.mother_mobile
            }));
        }

        const validContacts = contacts.filter(c => c.mobile);
        if (validContacts.length === 0) {
            return res.status(400).json({ message: 'No valid contacts found to import' });
        }

        const SmsGroupMember = require('../models/SmsGroupMember');
        const bulkData = validContacts.map(c => ({
            group_id: groupId,
            name: c.name,
            mobile: c.mobile
        }));

        await SmsGroupMember.bulkCreate(bulkData);

        return res.status(200).json({
            message: `Successfully imported ${bulkData.length} contacts into group`,
            imported_count: bulkData.length
        });
    } catch (error) {
        console.error('Error in importContactsToGroup:', error);
        return res.status(500).json({ message: 'Internal server error', error: error.message });
    }
};

exports.sendSms = async (req, res) => {
    try {
        if (req.user && req.user.school_id) {
            const School = require('../models/School');
            const school = await School.findByPk(req.user.school_id);
            if (school) {
                if (school.sms_provider === 'web_and_mobile_app') {
                    return res.status(400).json({ message: 'SMS is disabled globally for this school. Enable it under Settings.' });
                }
                const smsCredits = parseInt(school.sms_credits !== undefined && school.sms_credits !== null ? school.sms_credits : 0);
                if (smsCredits <= 0) {
                    return res.status(400).json({ message: 'Cannot send SMS. Your SMS Broadcast Credits are insufficient (0). Please recharge in the School Wallet.' });
                }
            }
        }

        const { numbers, message, sendername, peid, templateid, scheduled, groupId } = req.body;

        if (!message) {
            return res.status(400).json({ message: 'Message is required' });
        }

        let targetNumbers = numbers || '';

        if (groupId) {
            const SmsGroupMember = require('../models/SmsGroupMember');
            const members = await SmsGroupMember.findAll({ where: { group_id: groupId } });
            const groupNumbers = members.map(m => m.mobile).filter(Boolean).join(',');
            if (groupNumbers) {
                targetNumbers = targetNumbers ? `${targetNumbers},${groupNumbers}` : groupNumbers;
            }
        }

        if (!targetNumbers) {
            return res.status(400).json({ message: 'No recipient mobile numbers specified' });
        }

        const config = await getProviderConfig();
        
        let schoolConfig = null;
        if (req.user && req.user.school_id) {
            schoolConfig = await getSchoolProviderConfig(req.user.school_id);
        }
        const finalApikey = (schoolConfig && schoolConfig.apikey) || config.apikey;

        const queryParams = new URLSearchParams();
        const finalUsername = (schoolConfig && schoolConfig.username) || config.username;
        queryParams.set('username', finalUsername);
        queryParams.set('apikey', finalApikey);
        queryParams.set('message', message);
        
        const finalSendername = sendername || (schoolConfig && schoolConfig.sendername) || config.sendername;
        const finalPeid = peid || (schoolConfig && schoolConfig.peid) || config.peid;
        const finalTemplateid = templateid || (schoolConfig && schoolConfig.templateid) || config.templateid;

        queryParams.set('sendername', finalSendername);
        queryParams.set('smstype', 'TRANS');
        queryParams.set('numbers', targetNumbers);
        queryParams.set('peid', finalPeid);
        queryParams.set('templateid', finalTemplateid);

        if (scheduled) {
            queryParams.set('scheduled', scheduled);
        }

        // URLSearchParams toString() encodes spaces as '+'. Replace them with '%20' for legacy SMS gateways.
        const targetUrl = `http://sms.messageindia.in/v2/sendSMS?${queryParams.toString().replace(/\+/g, '%20')}`;

        console.log(`Sending authenticated SMS via MessageIndia gateway to: ${targetNumbers}`);
        const response = await fetch(targetUrl);
        const responseText = await response.text();

        return res.status(response.status).json({
            message: 'SMS gateway request executed',
            gateway_response: responseText,
            recipient_count: targetNumbers.split(',').length
        });
    } catch (error) {
        console.error('Error in sendSms:', error);
        return res.status(500).json({ message: 'Internal server error', error: error.message });
    }
};

// Get school-scoped SMS settings
exports.getSchoolConfig = async (req, res) => {
    try {
        const { role, school_id } = req.user;
        const targetSchoolId = (role === 'owner' || role === 'super_admin') 
            ? req.query.school_id || school_id 
            : school_id;
            
        if (!targetSchoolId) {
            return res.status(400).json({ message: 'School ID not found' });
        }
        
        const configSetting = await Setting.findOne({
            where: { key: 'sms.school_config', scope: 'school', school_id: targetSchoolId }
        });
        
        if (configSetting && configSetting.value) {
            const parsed = JSON.parse(configSetting.value);
            return res.status(200).json({
                username: parsed.username || '',
                sendername: parsed.sendername || '',
                smstype: parsed.smstype || 'TRANS',
                peid: parsed.peid || '',
                templateid: parsed.templateid || '',
                apikey: parsed.apikey || ''
            });
        }
        
        // Return default empty config
        return res.status(200).json({
            username: '',
            sendername: '',
            smstype: 'TRANS',
            peid: '',
            templateid: '',
            apikey: ''
        });
    } catch (error) {
        console.error('Error in getSchoolConfig:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// Save school-scoped SMS settings
exports.saveSchoolConfig = async (req, res) => {
    try {
        const { role, school_id } = req.user;
        const targetSchoolId = (role === 'owner' || role === 'super_admin') 
            ? req.body.school_id || school_id 
            : school_id;
            
        if (!targetSchoolId) {
            return res.status(400).json({ message: 'School ID not found' });
        }

        const { username, sendername, smstype, peid, templateid, apikey } = req.body;
        const value = JSON.stringify({ username, sendername, smstype, peid, templateid, apikey });

        const [setting, created] = await Setting.findOrCreate({
            where: { key: 'sms.school_config', scope: 'school', school_id: targetSchoolId },
            defaults: { scope: 'school', school_id: targetSchoolId, key: 'sms.school_config', value }
        });

        if (!created) {
            await setting.update({ value });
        }

        return res.status(200).json({
            message: 'SMS configuration saved successfully',
            config: { username, sendername, smstype, peid, templateid }
        });
    } catch (error) {
        console.error('Error in saveSchoolConfig:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// ----------------------------------------------------
// SMS Notification Triggers Config
// ----------------------------------------------------

// Default notification config shape
const DEFAULT_NOTIFICATIONS_CONFIG = {
    student_admission: { enabled: false, templateid: '', message: 'Dear {name}, Welcome to {school}! Your admission is confirmed. Roll No: {roll_no}.' },
    student_absent:    { enabled: false, templateid: '', message: 'Dear Parent, {name} was absent on {date}. Please contact school if this is incorrect.' },
    fees_due:          { enabled: false, templateid: '', message: 'Dear Parent, Fees of Rs.{amount} for {name} are due on {due_date}. Please pay at your earliest.' },
    fees_paid:         { enabled: false, templateid: '', message: 'Dear Parent, Fees of Rs.{amount} for {name} received successfully. Receipt No: {receipt_no}.' },
    staff_sms:         { enabled: false, templateid: '', message: 'Dear {name}, {message}' },
    teacher_sms:       { enabled: false, templateid: '', message: 'Dear {name}, {message}' },
    exam_result:       { enabled: false, templateid: '', message: 'Dear Parent, {name} scored {marks} in {exam}. Grade: {grade}.' },
};

exports.getNotificationsConfig = async (req, res) => {
    try {
        const { role, school_id } = req.user;
        const targetSchoolId = (role === 'owner' || role === 'super_admin')
            ? req.query.school_id || school_id
            : school_id;

        if (!targetSchoolId) {
            return res.status(400).json({ message: 'School ID not found' });
        }

        const setting = await Setting.findOne({
            where: { key: 'sms.notifications_config', scope: 'school', school_id: targetSchoolId }
        });

        if (setting && setting.value) {
            // Merge stored config with defaults to ensure all keys are present
            const stored = JSON.parse(setting.value);
            const merged = { ...DEFAULT_NOTIFICATIONS_CONFIG };
            for (const key of Object.keys(merged)) {
                if (stored[key]) {
                    merged[key] = { ...merged[key], ...stored[key] };
                }
            }
            return res.status(200).json(merged);
        }

        return res.status(200).json(DEFAULT_NOTIFICATIONS_CONFIG);
    } catch (error) {
        console.error('Error in getNotificationsConfig:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.saveNotificationsConfig = async (req, res) => {
    try {
        const { role, school_id } = req.user;
        const targetSchoolId = (role === 'owner' || role === 'super_admin')
            ? req.body.school_id || school_id
            : school_id;

        if (!targetSchoolId) {
            return res.status(400).json({ message: 'School ID not found' });
        }

        const value = JSON.stringify(req.body.config || req.body);

        const [setting, created] = await Setting.findOrCreate({
            where: { key: 'sms.notifications_config', scope: 'school', school_id: targetSchoolId },
            defaults: { scope: 'school', school_id: targetSchoolId, key: 'sms.notifications_config', value }
        });

        if (!created) {
            await setting.update({ value });
        }

        return res.status(200).json({ message: 'SMS notification triggers saved successfully' });
    } catch (error) {
        console.error('Error in saveNotificationsConfig:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

exports.gatewayGetGateways = async (req, res) => {
    try {
        const authorized = await validateGatewayAccess(req, res);
        if (!authorized) return;

        const gateways = [
            {
                id: "messageindia",
                name: "MessageIndia",
                description: "DLT compliant Indian gateway",
                status: "active"
            },
            {
                id: "twilio",
                name: "Twilio",
                description: "Global programmable SMS",
                status: "active"
            },
            {
                id: "web_and_mobile_app",
                name: "Web & Mobile App",
                description: "In-app messaging only",
                status: "active"
            }
        ];

        return res.status(200).json(gateways);
    } catch (error) {
        console.error('Error in gatewayGetGateways:', error);
        return res.status(500).json({ message: 'Internal server error', error: error.message });
    }
};
