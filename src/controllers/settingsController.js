const Setting = require('../models/Setting');
const { sequelize } = require('../config/database');

const ALLOWED_KEYS = new Set([
    'video_call.google_meet',
    'video_call.zoom',
    'wallet.packages',
    'wallet.pricing',
    'system.default_currency',
]);

// Ensure the settings table exists before any operation.
// This handles the race condition where a request arrives before
// sequelize.sync() has finished creating the table on first startup.
let tableEnsured = false;
async function ensureSettingsTable() {
    if (tableEnsured) return;
    try {
        await sequelize.query(`
            CREATE TABLE IF NOT EXISTS settings (
              id INT AUTO_INCREMENT PRIMARY KEY,
              scope ENUM('global', 'school') DEFAULT 'global',
              school_id INT NULL,
              \`key\` VARCHAR(120) NOT NULL,
              value LONGTEXT NULL,
              createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
              UNIQUE KEY unique_scope_school_key (scope, school_id, \`key\`)
            ) ENGINE=InnoDB;
        `);
        tableEnsured = true;
        console.log('[settingsController] settings table ensured.');
    } catch (err) {
        console.error('[settingsController] ensureSettingsTable error:', err.message);
    }
}

// GET /api/settings/:key
exports.getSetting = async (req, res) => {
    try {
        await ensureSettingsTable();
        const { key } = req.params;
        const setting = await Setting.findOne({ where: { key, scope: 'global' } });
        if (!setting) return res.json({});
        return res.json(JSON.parse(setting.value || '{}'));
    } catch (err) {
        console.error('getSetting error:', err);
        res.status(500).json({ message: 'Failed to fetch setting', error: err.message });
    }
};

// POST /api/settings/:key
exports.saveSetting = async (req, res) => {
    try {
        await ensureSettingsTable();
        const { key } = req.params;

        if (!ALLOWED_KEYS.has(key)) {
            return res.status(400).json({ message: `Unknown setting key: ${key}` });
        }

        const [setting, created] = await Setting.findOrCreate({
            where: { key, scope: 'global' },
            defaults: { scope: 'global', key, value: JSON.stringify(req.body) },
        });

        if (!created) {
            await setting.update({ value: JSON.stringify(req.body) });
        }

        return res.json({ message: 'Setting saved successfully', data: req.body });
    } catch (err) {
        console.error('saveSetting error:', err);
        res.status(500).json({ message: 'Failed to save setting', error: err.message });
    }
};
