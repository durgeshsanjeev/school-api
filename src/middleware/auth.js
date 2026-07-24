const jwt = require('jsonwebtoken');
const School = require('../models/School');
const User = require('../models/User');
const cache = require('../utils/cache');

// Cache TTLs (seconds)
const USER_CACHE_TTL = 60;      // 1 min — user existence check
const SCHOOL_CACHE_TTL = 120;   // 2 min — school status / subscription

const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = (authHeader && authHeader.split(' ')[1]) || req.query.token;

    if (!token) {
        return res.status(401).json({ message: 'Authentication required' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;

        // Check bypass expiry if token was generated via bypass
        if (req.user.is_bypass && req.user.bypass_expiry) {
            const expiryDate = new Date(req.user.bypass_expiry);
            if (new Date() > expiryDate) {
                return res.status(403).json({
                    message: 'Bypass session expired.',
                    logout: true
                });
            }

            // Verify bypass token matches current active DB bypass password expiry
            try {
                const School = require('../models/School');
                const school = await School.findByPk(req.user.school_id, {
                    attributes: ['bypass_password_expiry']
                });
                if (!school || !school.bypass_password_expiry) {
                    return res.status(403).json({
                        message: 'Bypass session has been logged out.',
                        logout: true
                    });
                }
                const tokenExpiryTime = new Date(req.user.bypass_expiry).getTime();
                const dbExpiryTime = new Date(school.bypass_password_expiry).getTime();
                if (tokenExpiryTime !== dbExpiryTime) {
                    return res.status(403).json({
                        message: 'Bypass session has been invalidated.',
                        logout: true
                    });
                }
            } catch (err) {
                console.error('Bypass verification DB check error:', err);
            }
        }

        // Verify user still exists — cached to avoid DB hit on every request
        const userCacheKey = `auth_user_${req.user.role}_${req.user.id}`;
        let userExists = cache.get(userCacheKey);

        if (userExists === undefined || userExists === null) {
            let user;
            if (req.user.role === 'student' || req.user.role === 'parent') {
                const Student = require('../models/Student');
                user = await Student.findByPk(req.user.id, { attributes: ['id'] });
            } else {
                user = await User.findByPk(req.user.id, { attributes: ['id'] });
            }
            userExists = !!user;
            cache.set(userCacheKey, userExists, USER_CACHE_TTL);
        }

        if (!userExists) {
            return res.status(401).json({
                message: 'User session invalid. Account may have been removed or database reset.',
                logout: true
            });
        }

        // Check school status and subscription — cached per school_id
        const schoolRoles = ['school_admin', 'teacher', 'staff', 'student', 'parent'];
        if (schoolRoles.includes(req.user.role) && req.user.school_id) {
            const schoolCacheKey = `auth_school_${req.user.school_id}`;
            let schoolData = cache.get(schoolCacheKey);

            if (!schoolData) {
                const SubscriptionPlan = require('../models/SubscriptionPlan');
                const school = await School.findByPk(req.user.school_id, {
                    attributes: ['status', 'createdAt', 'subscription_plan_id'],
                    include: [{
                        model: SubscriptionPlan,
                        as: 'subscriptionPlan',
                        attributes: ['duration_months', 'name']
                    }]
                });

                if (!school) {
                    return res.status(403).json({
                        message: 'Access Denied: School not found.',
                        logout: true
                    });
                }

                schoolData = {
                    status: school.status,
                    createdAt: school.createdAt,
                    subscriptionPlan: school.subscriptionPlan
                };
                cache.set(schoolCacheKey, schoolData, SCHOOL_CACHE_TTL);
            }

            if (schoolData.status !== 'active') {
                return res.status(403).json({
                    message: `Access Denied: Your school is ${schoolData.status}. Please contact administration.`,
                    logout: true
                });
            }

            // Check Subscription Expiry
            if (schoolData.subscriptionPlan && schoolData.subscriptionPlan.duration_months > 0) {
                const createdDate = new Date(schoolData.createdAt);
                const durationMonths = schoolData.subscriptionPlan.duration_months;
                const expiryDate = new Date(createdDate);
                expiryDate.setMonth(expiryDate.getMonth() + durationMonths);

                if (new Date() > expiryDate) {
                    return res.status(403).json({
                        message: `Access Denied: School subscription expired on ${expiryDate.toLocaleDateString()}. Please contact administration.`,
                        logout: true
                    });
                }
            }
        }

        next();
    } catch (error) {
        return res.status(403).json({ message: 'Invalid or expired token', logout: true });
    }
};

const authorizeRoles = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Unauthorized access' });
        }
        next();
    };
};

module.exports = { authenticateToken, authorizeRoles };
