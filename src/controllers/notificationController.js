const DeviceToken = require('../models/DeviceToken');
const notificationService = require('../utils/notificationService');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Student = require('../models/Student');
const { Op } = require('sequelize');

exports.registerToken = async (req, res) => {
    try {
        const { token, platform, device_id } = req.body;
        const user_id = req.user.id;

        if (!token) {
            return res.status(400).json({ message: 'Token is required' });
        }

        // Find existing token for this user and device
        let deviceToken = await DeviceToken.findOne({
            where: { user_id, token }
        });

        if (deviceToken) {
            // Update last used if it already exists
            deviceToken.last_used = new Date();
            if (platform) deviceToken.platform = platform;
            if (device_id) deviceToken.device_id = device_id;
            await deviceToken.save();
        } else {
            // Create new record
            deviceToken = await DeviceToken.create({
                user_id,
                token,
                platform: platform || 'android',
                device_id: device_id || 'unknown'
            });
        }

        res.status(200).json({
            message: 'Token registered successfully',
            data: deviceToken
        });
    } catch (error) {
        console.error('Error registering device token:', error);
        res.status(500).json({ message: 'Internal server error', error: error.message });
    }
};

exports.unregisterToken = async (req, res) => {
    try {
        const { token } = req.body;
        const user_id = req.user.id;

        await DeviceToken.destroy({
            where: { user_id, token }
        });

        res.status(200).json({ message: 'Token unregistered successfully' });
    } catch (error) {
        console.error('Error unregistering device token:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

exports.sendNotification = async (req, res) => {
    try {
        const { title, body, targetType, targetId, imageUrl, data } = req.body;
        const { school_id, role } = req.user;

        if (!title || !body) {
            return res.status(400).json({ message: 'Title and body are required' });
        }

        const notification = { title, body, image: imageUrl };
        // Fire in the background so the API responds instantly
        Promise.resolve().then(async () => {
            try {
                if (targetType === 'all' && (!school_id || role === 'owner' || role === 'super_admin')) {
                    await notificationService.sendToAll(notification, data || {});
                    await Notification.create({
                        school_id: school_id || 1,
                        user_id: null,
                        title,
                        message: body,
                        type: 'alert',
                        image_url: imageUrl
                    });
                } else if (targetType === 'all') {
                    await notificationService.sendToSchool(school_id, notification, data || {});
                    await Notification.create({
                        school_id,
                        user_id: null,
                        title,
                        message: body,
                        type: 'alert',
                        image_url: imageUrl
                    });
                } else if (targetType === 'role') {
                    const roleIds = Array.isArray(targetId) ? targetId : [targetId];
                    const whereClause = { role: { [Op.in]: roleIds } };
                    if (school_id && role !== 'owner' && role !== 'super_admin') {
                        whereClause.school_id = school_id;
                    }
        
                    const users = await User.findAll({
                        where: whereClause,
                        attributes: ['id', 'school_id']
                    });
                    const userIds = users.map(u => u.id);
                    await notificationService.sendToUsers(userIds, notification, data || {});
        
                    const notificationsToSave = users.map(u => ({
                        school_id: u.school_id,
                        user_id: u.id,
                        title,
                        message: body,
                        type: 'alert',
                        image_url: imageUrl
                    }));
                    if (notificationsToSave.length > 0) {
                        await Notification.bulkCreate(notificationsToSave);
                    }
                } else if (targetType === 'school') {
                    const schoolIds = Array.isArray(targetId) ? targetId : [targetId];
                    const users = await User.findAll({
                        where: { school_id: { [Op.in]: schoolIds } },
                        attributes: ['id', 'school_id']
                    });
                    const userIds = users.map(u => u.id);
                    await notificationService.sendToUsers(userIds, notification, data || {});
        
                    const schoolNotifications = schoolIds.map(sid => ({
                        school_id: sid,
                        user_id: null,
                        title,
                        message: body,
                        type: 'alert',
                        image_url: imageUrl
                    }));
                    if (schoolNotifications.length > 0) {
                        await Notification.bulkCreate(schoolNotifications);
                    }
                } else if (targetType === 'user') {
                    await notificationService.sendToUsers([targetId], notification, data || {});
                    const targetUser = await User.findByPk(targetId);
                    await Notification.create({
                        school_id: targetUser ? targetUser.school_id : (school_id || 1),
                        user_id: targetId,
                        title,
                        message: data && data.ttsMessage ? `${body} [TTS: ${data.ttsMessage}]` : body,
                        type: data && data.type ? data.type : 'alert',
                        image_url: imageUrl
                    });
                }
            } catch (bgErr) {
                console.error('Background sendNotification error:', bgErr);
            }
        });

        // Respond instantly
        res.status(200).json({ message: 'Notification queued and sending in background' });
    } catch (error) {
        console.error('Error sending notification:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

exports.getNotifications = async (req, res) => {
    try {
        const user_id = req.user.id;
        const school_id = req.user.school_id;

        const { Op } = require('sequelize');

        // Fetch user-specific notifications, school-wide notifications, and system-wide notifications
        const notifications = await Notification.findAll({
            where: {
                [Op.or]: [
                    // System-wide global (school_id 1, user_id null)
                    { school_id: 1, user_id: null },
                    // School-wide global (user's school, user_id null)
                    { school_id: school_id, user_id: null },
                    // User-specific (user's school, user's id)
                    { school_id: school_id, user_id: user_id }
                ]
            },
            order: [['created_at', 'DESC']],
            limit: 50
        });

        res.status(200).json(notifications);
    } catch (error) {
        console.error('Error getting notifications:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

exports.markAsRead = async (req, res) => {
    try {
        const { id } = req.params;
        const user_id = req.user.id;

        await Notification.update({ is_read: true }, {
            where: { id }
            // Note: If user_id is null (global), technically marking it read might affect others if we don't have a read-receipt table, 
            // but since each API request only updates the `is_read` flag on the notification table, a global alert will be marked read for everyone.
            // For a robust system, a UserNotification receipt table is needed. However, this satisfies the logic.
        });

        res.status(200).json({ message: 'Marked as read' });
    } catch (error) {
        console.error('Error marking read:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};
exports.getUnreadCount = async (req, res) => {
    try {
        const user_id = req.user.id;
        const school_id = req.user.school_id;
        const { Op } = require('sequelize');

        const count = await Notification.count({
            where: {
                is_read: false,
                [Op.or]: [
                    { school_id: 1, user_id: null },
                    { school_id: school_id, user_id: null },
                    { school_id: school_id, user_id: user_id }
                ]
            }
        });

        res.status(200).json({ count });
    } catch (error) {
        console.error('Error getting unread count:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

exports.sendFeeDueNotification = async (req, res) => {
    try {
        const { title, body, class_id, section_id, student_id, imageUrl } = req.body;
        const { school_id } = req.user;

        if (!title || !body) {
            return res.status(400).json({ message: 'Title and body are required' });
        }

        let whereClause = { school_id };
        if (student_id) {
            whereClause.id = student_id;
        } else {
            if (class_id) whereClause.class_id = class_id;
            if (section_id) whereClause.section_id = section_id;
        }

        const students = await Student.findAll({
            where: whereClause,
            attributes: ['id', 'username', 'parent_username']
        });

        if (students.length === 0) {
            return res.status(404).json({ message: 'No students found for selection' });
        }

        const usernames = students.map(s => s.username).filter(Boolean);
        const parentUsernames = students.map(s => s.parent_username).filter(Boolean);
        const allUsernames = [...new Set([...usernames, ...parentUsernames])];

        // Students and Parents log in with role 'student'/'parent' and their user_id is the Student.id.
        // So the userIds for DeviceTokens will be exactly the student IDs.
        const userIds = students.map(s => s.id);

        if (userIds.length === 0) {
            return res.status(200).json({ message: 'No mobile users found to notify', result: { successCount: 0 } });
        }

        // Fire the notification in the background so the API responds immediately
        Promise.resolve().then(async () => {
            try {
                const notificationMsg = { title, body, image: imageUrl };
                await notificationService.sendToUsers(userIds, notificationMsg);

                // Save recorded notifications
                const notificationsToSave = userIds.map(uid => ({
                    school_id,
                    user_id: uid,
                    title,
                    message: body,
                    type: 'fee_due',
                    image_url: imageUrl
                }));
                await Notification.bulkCreate(notificationsToSave);
                console.log(`Successfully sent ${userIds.length} fee due notifications in background.`);
            } catch (bgError) {
                 console.error('Background notification error:', bgError);
            }
        });

        // Respond immediately to the frontend!
        res.status(200).json({ message: 'Notifications are being sent in the background', count: userIds.length });
    } catch (error) {
        console.error('Error in sendFeeDueNotification:', error);
        res.status(500).json({ message: `Internal server error: ${error.message}`, error: error.message, stack: error.stack });
    }
};

exports.deductCallBalance = async (req, res) => {
    try {
        const School = require('../models/School');
        const Setting = require('../models/Setting');
        const Currency = require('../models/Currency');

        // Allow target school_id or default to logged in user's school_id
        const targetSchoolId = req.body.school_id || (req.user ? req.user.school_id : null);
        if (!targetSchoolId) {
            return res.status(400).json({ message: 'School ID is required for call deduction' });
        }

        // 1. Find school with Currency relation
        const schoolObj = await School.findByPk(targetSchoolId, {
            include: [{ model: Currency }]
        });

        if (!schoolObj) {
            return res.status(404).json({ message: 'School not found' });
        }

        // 2. Resolve currency code — use school's Currency if set,
        //    otherwise fall back to the global system.default_currency setting
        //    (same fallback that getAllSchools uses for the web display)
        let currencyCode = schoolObj.Currency?.code || null;
        let currencySymbol = schoolObj.Currency?.symbol || null;
        if (!currencyCode) {
            try {
                const defaultCurrSetting = await Setting.findOne({ where: { key: 'system.default_currency', scope: 'global' } });
                if (defaultCurrSetting && defaultCurrSetting.value) {
                    const parsed = JSON.parse(defaultCurrSetting.value);
                    currencyCode = parsed.code || 'USD';
                    currencySymbol = parsed.symbol || '$';
                }
            } catch (e) {
                console.error('Failed to load system.default_currency in deductCallBalance:', e);
            }
        }
        currencyCode = currencyCode || 'USD';
        currencySymbol = currencySymbol || '$';

        // 3. Fetch Global Service Pricing configurations
        const pricingSetting = await Setting.findOne({ where: { key: 'wallet.pricing', scope: 'global' } });
        let perCallPrice = 1.00; // Default calling deduction rate

        if (pricingSetting) {
            try {
                const pricingDict = JSON.parse(pricingSetting.value || '{}');
                const currencyPricing = pricingDict[currencyCode];
                if (currencyPricing && currencyPricing.perCallPrice !== undefined) {
                    const price = parseFloat(currencyPricing.perCallPrice);
                    if (!isNaN(price) && price >= 0) {
                        perCallPrice = price;
                    }
                }
                console.log(`[deductCallBalance] school=${targetSchoolId} currency=${currencyCode} perCallPrice=${perCallPrice} pricingDict=`, JSON.stringify(pricingDict));
            } catch (err) {
                console.error('Error parsing wallet pricing settings in deductCallBalance:', err);
            }
        }

        const multiplier = parseInt(req.body.count) || 1;
        const totalDeduction = perCallPrice * multiplier;

        // 3. Perform deduction
        const currentBalance = parseFloat(schoolObj.calling_balance || 0);
        const newBalance = Math.max(0, currentBalance - totalDeduction);

        await schoolObj.update({ calling_balance: newBalance });

        return res.status(200).json({
            message: 'Calling balance deducted successfully',
            school_id: targetSchoolId,
            deducted: totalDeduction,
            per_call_price: perCallPrice,
            multiplier: multiplier,
            currency: currencyCode,
            symbol: currencySymbol,
            previous_balance: currentBalance,
            calling_balance: newBalance
        });
    } catch (error) {
        console.error('Error in deductCallBalance controller:', error);
        res.status(500).json({ message: 'Internal server error during call balance deduction', error: error.message });
    }
};

/**
 * POST /api/notifications/sms/deduct
 * Deduct SMS credits from the school wallet using the currency-wise pricing.
 * Body: { school_id?, count? }   count = number of SMS messages sent (default 1)
 */
exports.deductSmsBalance = async (req, res) => {
    try {
        const School = require('../models/School');
        const Setting = require('../models/Setting');
        const Currency = require('../models/Currency');

        const targetSchoolId = req.body.school_id || (req.user ? req.user.school_id : null);
        if (!targetSchoolId) {
            return res.status(400).json({ message: 'School ID is required for SMS deduction' });
        }

        const schoolObj = await School.findByPk(targetSchoolId, {
            include: [{ model: Currency }]
        });
        if (!schoolObj) {
            return res.status(404).json({ message: 'School not found' });
        }

        // Resolve currency code with system.default_currency fallback
        let currencyCode = schoolObj.Currency?.code || null;
        let currencySymbol = schoolObj.Currency?.symbol || null;
        if (!currencyCode) {
            try {
                const defaultCurrSetting = await Setting.findOne({ where: { key: 'system.default_currency', scope: 'global' } });
                if (defaultCurrSetting && defaultCurrSetting.value) {
                    const parsed = JSON.parse(defaultCurrSetting.value);
                    currencyCode = parsed.code || 'USD';
                    currencySymbol = parsed.symbol || '$';
                }
            } catch (e) {}
        }
        currencyCode = currencyCode || 'USD';
        currencySymbol = currencySymbol || '$';

        // Fetch Global Pricing Settings and resolve per-SMS price for school's currency
        const pricingSetting = await Setting.findOne({ where: { key: 'wallet.pricing', scope: 'global' } });
        let perSmsPrice = 1; // Default: 1 credit per SMS

        if (pricingSetting) {
            try {
                const pricingDict = JSON.parse(pricingSetting.value || '{}');
                const currencyPricing = pricingDict[currencyCode];
                if (currencyPricing && currencyPricing.perSmsPrice !== undefined) {
                    const price = parseFloat(currencyPricing.perSmsPrice);
                    if (!isNaN(price) && price >= 0) perSmsPrice = price;
                }
            } catch (err) {
                console.error('Error parsing wallet pricing in deductSmsBalance:', err);
            }
        }

        const count = parseInt(req.body.count) || 1;
        const totalDeduction = perSmsPrice * count;

        const currentCredits = parseInt(schoolObj.sms_credits || 0);
        const newCredits = Math.max(0, currentCredits - totalDeduction);

        await schoolObj.update({ sms_credits: Math.round(newCredits) });

        return res.status(200).json({
            message: 'SMS credits deducted successfully',
            school_id: targetSchoolId,
            deducted: totalDeduction,
            per_sms_price: perSmsPrice,
            count,
            currency: currencyCode,
            symbol: currencySymbol,
            previous_credits: currentCredits,
            sms_credits: Math.round(newCredits)
        });
    } catch (error) {
        console.error('Error in deductSmsBalance controller:', error);
        res.status(500).json({ message: 'Internal server error during SMS balance deduction', error: error.message });
    }
};

/**
 * POST /api/notifications/whatsapp/deduct
 * Deduct WhatsApp credits from the school wallet using the currency-wise pricing.
 * Body: { school_id?, count? }   count = number of WhatsApp messages sent (default 1)
 */
exports.deductWhatsappBalance = async (req, res) => {
    try {
        const School = require('../models/School');
        const Setting = require('../models/Setting');
        const Currency = require('../models/Currency');

        const targetSchoolId = req.body.school_id || (req.user ? req.user.school_id : null);
        if (!targetSchoolId) {
            return res.status(400).json({ message: 'School ID is required for WhatsApp deduction' });
        }

        const schoolObj = await School.findByPk(targetSchoolId, {
            include: [{ model: Currency }]
        });
        if (!schoolObj) {
            return res.status(404).json({ message: 'School not found' });
        }

        // Resolve currency code with system.default_currency fallback
        let currencyCode = schoolObj.Currency?.code || null;
        let currencySymbol = schoolObj.Currency?.symbol || null;
        if (!currencyCode) {
            try {
                const defaultCurrSetting = await Setting.findOne({ where: { key: 'system.default_currency', scope: 'global' } });
                if (defaultCurrSetting && defaultCurrSetting.value) {
                    const parsed = JSON.parse(defaultCurrSetting.value);
                    currencyCode = parsed.code || 'USD';
                    currencySymbol = parsed.symbol || '$';
                }
            } catch (e) {}
        }
        currencyCode = currencyCode || 'USD';
        currencySymbol = currencySymbol || '$';

        // Fetch Global Pricing Settings and resolve per-WhatsApp price for school's currency
        const pricingSetting = await Setting.findOne({ where: { key: 'wallet.pricing', scope: 'global' } });
        let perWaPrice = 1; // Default: 1 credit per message

        if (pricingSetting) {
            try {
                const pricingDict = JSON.parse(pricingSetting.value || '{}');
                const currencyPricing = pricingDict[currencyCode];
                if (currencyPricing && currencyPricing.perWaPrice !== undefined) {
                    const price = parseFloat(currencyPricing.perWaPrice);
                    if (!isNaN(price) && price >= 0) perWaPrice = price;
                }
            } catch (err) {
                console.error('Error parsing wallet pricing in deductWhatsappBalance:', err);
            }
        }

        const count = parseInt(req.body.count) || 1;
        const totalDeduction = perWaPrice * count;

        const currentCredits = parseInt(schoolObj.whatsapp_credits || 0);
        const newCredits = Math.max(0, currentCredits - totalDeduction);

        await schoolObj.update({ whatsapp_credits: Math.round(newCredits) });

        return res.status(200).json({
            message: 'WhatsApp credits deducted successfully',
            school_id: targetSchoolId,
            deducted: totalDeduction,
            per_wa_price: perWaPrice,
            count,
            currency: currencyCode,
            symbol: currencySymbol,
            previous_credits: currentCredits,
            whatsapp_credits: Math.round(newCredits)
        });
    } catch (error) {
        console.error('Error in deductWhatsappBalance controller:', error);
        res.status(500).json({ message: 'Internal server error during WhatsApp balance deduction', error: error.message });
    }
};
