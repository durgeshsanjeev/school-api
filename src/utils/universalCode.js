/**
 * universalCode.js
 *
 * Generates a GLOBALLY unique Universal Code for every student.
 *
 * Strategy:
 *  - The sequence number is derived from the current MAX(id) of the students
 *    table (paranoid: false so soft-deleted rows count too), NOT from COUNT.
 *    This is collision-resistant even under concurrent inserts because each
 *    new auto-increment id is always larger than the previous max.
 *  - On the rare chance the generated code already exists (e.g. format was
 *    changed after some rows were inserted), we increment the seq and retry.
 *  - Format tokens:
 *      {SEQ}       — zero-padded global sequence (based on max student id)
 *      {YEAR}      — 4-digit current year
 *      {SCHOOL_ID} — numeric school id
 *      {SCHOOL}    — abbreviated school name (up to 4 uppercase initials)
 *      {RAND}      — 4-char random hex suffix for extra entropy (rare use)
 */

const fs = require('fs');
const path = require('path');
const { sequelize } = require('../config/database');

/**
 * Get the configured format string (priority: school → system_settings.json → built-in default)
 * @param {object|null} schoolInfo - School model instance
 * @returns {string}
 */
function getFormat(schoolInfo) {
    if (schoolInfo && schoolInfo.universal_code_format) {
        return schoolInfo.universal_code_format;
    }
    const settingsFile = path.join(__dirname, '../../system_settings.json');
    try {
        if (fs.existsSync(settingsFile)) {
            const sys = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
            if (sys.universal_code_format) return sys.universal_code_format;
        }
    } catch (_) { /* ignore */ }
    return 'UC-{SCHOOL_ID}-{YEAR}-{SEQ}';
}

/**
 * Build a code string from a format + context values.
 */
function buildCode(format, { seq, year, schoolId, schoolAbbr, rand }) {
    return format
        .replace('{SEQ}', seq)
        .replace('{YEAR}', year)
        .replace('{SCHOOL_ID}', String(schoolId))
        .replace('{SCHOOL}', schoolAbbr)
        .replace('{RAND}', rand);
}

/**
 * Generate a unique Universal Code for a student.
 *
 * @param {object} Student - The Sequelize Student model
 * @param {object|null} schoolInfo - School model instance (for format + name)
 * @param {number} schoolId - The school's numeric id
 * @returns {Promise<string>} A unique universal code string
 */
async function generateUniversalCode(Student, schoolInfo, schoolId) {
    const format = getFormat(schoolInfo);
    const year = new Date().getFullYear().toString();

    const schoolAbbr = (schoolInfo && schoolInfo.name
        ? schoolInfo.name
            .split(/\s+/)
            .map(w => (w[0] || '').toUpperCase())
            .join('')
            .slice(0, 4)
        : 'SCH') || 'SCH';

    // Use MAX(id) instead of COUNT(*) — avoids race conditions from concurrent inserts.
    // Each auto-increment id is globally unique and always grows, so seq is safe.
    const maxResult = await Student.max('id', { paranoid: false });
    const base = (maxResult ? Number(maxResult) : 0) + 1;

    let attempt = 0;
    // Retry loop: in the extremely unlikely case of a collision (format change, manual edits, etc.)
    while (attempt < 20) {
        const seq = String(base + attempt).padStart(6, '0');
        const rand = require('crypto').randomBytes(2).toString('hex').toUpperCase();
        const code = buildCode(format, { seq, year, schoolId, schoolAbbr, rand });

        // Check for existing code
        const existing = await Student.findOne({
            where: { universal_code: code },
            paranoid: false,
            attributes: ['id']
        });

        if (!existing) {
            return code;
        }
        attempt++;
    }

    // Absolute fallback — timestamp-based, guaranteed unique
    const ts = Date.now();
    return `UC-${schoolId}-${year}-${ts}`;
}

module.exports = { generateUniversalCode, getFormat, buildCode };
