const admin = require('firebase-admin');
const DeviceToken = require('../models/DeviceToken');

const fs = require('fs');
const path = require('path');

// Initialize Firebase Admin with credentials from environment or file
try {
    const serviceAccountPath = path.join(__dirname, '../../firebase-service-account.json');

    let serviceAccount;
    if (fs.existsSync(serviceAccountPath)) {
        // Option 1: Load directly from the JSON file to completely bypass string escaping issues
        const fileContent = fs.readFileSync(serviceAccountPath, 'utf8');
        serviceAccount = JSON.parse(fileContent);
        console.log('Loaded Firebase service account from firebase-service-account.json');
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT) {
        // Option 2: Fallback to environment variable
        let saString = process.env.FIREBASE_SERVICE_ACCOUNT;
        if (saString.startsWith("'") && saString.endsWith("'")) {
            saString = saString.slice(1, -1);
        }
        serviceAccount = JSON.parse(saString);

        // Fix for "Failed to parse private key: Error: Too few bytes to read ASN.1 value."
        if (serviceAccount.private_key) {
            let key = serviceAccount.private_key;
            key = key.replace(/\\n/g, '\n');
            const beginBlock = "-----BEGIN PRIVATE KEY-----";
            const endBlock = "-----END PRIVATE KEY-----";

            if (key.includes(beginBlock) && key.includes(endBlock)) {
                let innerKey = key.substring(key.indexOf(beginBlock) + beginBlock.length, key.indexOf(endBlock));
                innerKey = innerKey.replace(/\s+/g, '');
                const chunks = innerKey.match(/.{1,64}/g);
                if (chunks) {
                    serviceAccount.private_key = `${beginBlock}\n${chunks.join('\n')}\n${endBlock}\n`;
                }
            } else {
                console.warn("Firebase Admin Initialization: PRIVATE_KEY might be missing BEGIN/END tags.");
            }
        }
    }

    if (serviceAccount) {
        admin.initializeApp({
            credential: admin.credential.cert(serviceAccount)
        });
        console.log('Firebase Admin initialized successfully');
    } else {
        console.warn('Firebase Admin NOT initialized: Missing credentials file or FIREBASE_SERVICE_ACCOUNT env var');
    }
} catch (error) {
    console.error('Error initializing Firebase Admin:', error.message);
    if (error.stack) console.debug(error.stack);
}

/**
 * Send push notification to specific users
 * @param {Array<number>} userIds - Array of user IDs
 * @param {Object} notification - Notification object { title, body }
 * @param {Object} data - Optional data payload
 */
exports.sendToUsers = async (userIds, notification, data = {}) => {
    try {
        // Get all tokens for these users
        const tokens = await DeviceToken.findAll({
            where: { user_id: userIds }
        });

        if (tokens.length === 0) return;

        const fcmTokens = tokens.map(t => t.token);

        // Firebase Admin messaging.sendEachForMulticast is legacy, use sendEach
        const messages = fcmTokens.map(token => ({
            token,
            notification: {
                title: notification.title,
                body: notification.body,
                ...(notification.image || notification.imageUrl ? { image: notification.image || notification.imageUrl } : {})
            },
            data,
            android: {
                priority: 'high',
                notification: {
                    channelId: 'school_notifications_v1',
                    priority: 'max',
                    visibility: 'public',
                    defaultSound: true,
                    defaultVibrateTimings: true,
                    ...(notification.image || notification.imageUrl ? { imageUrl: notification.image || notification.imageUrl } : {})
                }
            },
            apns: {
                payload: {
                    aps: {
                        badge: 1,
                        sound: 'default'
                    }
                }
            }
        }));

        const response = await admin.messaging().sendEach(messages);
        console.log(`Successfully sent ${response.successCount} notifications out of ${messages.length}`);

        // Handle failed tokens (e.g., remove invalid ones)
        response.responses.forEach(async (resp, index) => {
            if (!resp.success) {
                const error = resp.error;
                if (error.code === 'messaging/registration-token-not-registered' ||
                    error.code === 'messaging/invalid-registration-token') {
                    // Remove expired/invalid token
                    await DeviceToken.destroy({ where: { token: fcmTokens[index] } });
                }
            }
        });

        return response;
    } catch (error) {
        console.error('Error sending push notifications:', error);
    }
};

/**
 * Send push notification to a specific school (e.g. all staff)
 * @param {number} schoolId 
 * @param {Object} notification 
 */
exports.sendToSchool = async (schoolId, notification, data = {}) => {
    try {
        const User = require('../models/User');
        const users = await User.findAll({
            where: { school_id: schoolId },
            attributes: ['id']
        });

        const userIds = users.map(u => u.id);
        return this.sendToUsers(userIds, notification, data);
    } catch (error) {
        console.error('Error sending school notification:', error);
    }
};

/**
 * Send push notification to ALL users in the system (Owner Admin functionality)
 */
exports.sendToAll = async (notification, data = {}) => {
    try {
        const tokens = await DeviceToken.findAll();
        if (tokens.length === 0) return;

        const fcmTokens = tokens.map(t => t.token);
        const messages = fcmTokens.map(token => ({
            token,
            notification: {
                title: notification.title,
                body: notification.body,
                ...(notification.image || notification.imageUrl ? { image: notification.image || notification.imageUrl } : {})
            },
            data,
            android: {
                priority: 'high',
                notification: {
                    channelId: 'school_notifications_v1',
                    priority: 'max',
                    visibility: 'public',
                    defaultSound: true,
                    defaultVibrateTimings: true,
                    ...(notification.image || notification.imageUrl ? { imageUrl: notification.image || notification.imageUrl } : {})
                }
            }
        }));

        const response = await admin.messaging().sendEach(messages);
        return response;
    } catch (error) {
        console.error('Error sending global notification:', error);
    }
};

