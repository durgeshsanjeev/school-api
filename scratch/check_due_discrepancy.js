const Student = require('../src/models/Student');
const Class = require('../src/models/Class');
const School = require('../src/models/School');
const FeeMaster = require('../src/models/FeeMaster');
const FeeType = require('../src/models/FeeType');
const FeePayment = require('../src/models/FeePayment');
const Session = require('../src/models/Session');
const Currency = require('../src/models/Currency');
const { sequelize } = require('../src/config/database');
const { Op } = require('sequelize');
require('../src/models/associations')();

function getStopFromRoute(route, stopId) {
    if (!route || !route.stops || stopId === null || stopId === undefined || stopId === '') return null;
    const stops = typeof route.stops === 'string'
        ? JSON.parse(route.stops)
        : (route.stops || []);
    if (!Array.isArray(stops)) return null;

    const byId = stops.find((s) => s.id !== undefined && String(s.id) === String(stopId));
    if (byId) return byId;

    const byName = stops.find((s) => s.name && String(s.name) === String(stopId));
    if (byName) return byName;

    const idx = parseInt(stopId);
    if (!isNaN(idx) && idx >= 0 && idx < stops.length) {
        return stops[idx];
    }
    return null;
}

function getClassRank(name) {
    if (!name) return 0;
    const n = name.toLowerCase().trim();
    if (n.includes('play') || n.includes('nursery')) return 1;
    if (n.includes('lkg')) return 2;
    if (n.includes('ukg')) return 3;
    const match = n.match(/\d+/);
    if (match) return parseInt(match[0]) + 3;
    return 4;
}

async function check() {
    try {
        await sequelize.authenticate();
        console.log('DB Connected');

        // Let's find all schools to see which one we have
        const schools = await School.findAll();
        for (const school of schools) {
            console.log(`School: ID=${school.id}, Name=${school.name}, composition_wise_fee=${school.composition_wise_fee}`);
            const session = await Session.findOne({ where: { school_id: school.id, status: 'active' } });
            if (!session) {
                console.log(`No active session for school ${school.id}`);
                continue;
            }
            console.log(`Active Session: ID=${session.id}, Code=${session.session_code}`);

            // 1. Calculate dashboard due fees
            const sessionFilter = { session_id: session.id };
            const studentSessionFilter = {
                [Op.or]: [
                    { session_id: session.id },
                    { session_id: null }
                ]
            };

            const studentCount = await Student.count({ where: { school_id: school.id, status: 'active', ...studentSessionFilter } });
            const totalPaidFees = await FeePayment.sum('amount_paid', { 
                where: { school_id: school.id },
                include: [{
                    model: FeeMaster,
                    as: 'feeStructure',
                    where: { session_id: session.id }
                }]
            }) || 0;
            const totalDiscountFees = await FeePayment.sum('discount_amount', { 
                where: { school_id: school.id },
                include: [{
                    model: FeeMaster,
                    as: 'feeStructure',
                    where: { session_id: session.id }
                }]
            }) || 0;
            const studentCountsByClass = await Student.findAll({
                where: { school_id: school.id, status: 'active', ...studentSessionFilter },
                attributes: ['class_id', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
                group: ['class_id'],
                raw: true
            });
            const feeStructures = await FeeMaster.findAll({
                where: { school_id: school.id, ...sessionFilter },
                include: [{ model: FeeType, as: 'feeType' }],
                raw: true,
                nest: true
            });

            const classStudentMap = {};
            studentCountsByClass.forEach(item => {
                const cid = item.class_id;
                if (cid != null) {
                    classStudentMap[cid] = parseInt(item.count);
                }
            });

            let estimatedTotalRevenue = 0;
            feeStructures.forEach(fee => {
                const count = classStudentMap[fee.class_id] || 0;
                const multiplier = fee.fee_frequency === 'monthly' ? 12 : 1;
                estimatedTotalRevenue += parseFloat(fee.amount || 0) * multiplier * count;
            });

            const totalClearedFees = parseFloat(totalPaidFees || 0) + parseFloat(totalDiscountFees || 0);
            const totalDueFeesDashboard = Math.max(0, estimatedTotalRevenue - totalClearedFees);

            console.log(`DASHBOARD: studentCount=${studentCount}, totalPaidFees=${totalPaidFees}, totalDiscountFees=${totalDiscountFees}`);
            console.log(`DASHBOARD: estimatedTotalRevenue=${estimatedTotalRevenue}, totalDueFees=${totalDueFeesDashboard}`);

            // 2. Calculate using fees page logic
            // Get all students for this school/session like the API getAllStudents does (no status/session filter, paranoid: false)
            const students = await Student.findAll({
                where: { school_id: school.id },
                include: [Class],
                paranoid: false
            });

            // Get all fee masters for this school/session
            const feeMasters = await FeeMaster.findAll({
                where: { school_id: school.id, ...sessionFilter },
                include: [{ model: FeeType, as: 'feeType' }]
            });

            const feeTypesList = await FeeType.findAll({ where: { school_id: school.id } });
            
            // Get all payments (reports) for this school/session
            const reports = await FeePayment.findAll({
                where: { school_id: school.id },
                include: [{ model: FeeMaster, as: 'feeStructure', include: [{ model: FeeType, as: 'feeType' }] }]
            });

            const calculateStudentDue = (student, targetSessionId) => {
                const cId = student.class_id;
                if (!cId) return 0;

                const isComposition = !!school.composition_wise_fee;

                // Get all fee masters for this class + session
                const classFeemasters = feeMasters.filter((fm) => fm.class_id === cId && fm.session_id.toString() === targetSessionId.toString());
                const classFeesMasterIds = new Set(classFeemasters.map((fm) => fm.id));
                const classFeeTypeIds = new Set(classFeemasters.map((fm) => fm.fee_type_id));

                const payable = classFeemasters.reduce((sum, fm) => {
                    const typeName = fm.feeType?.name?.toLowerCase() || '';

                    if (typeName.includes('transport')) {
                        const freq = fm.fee_frequency || '';
                        // Transport in composition mode is one-time UNLESS explicitly set to monthly
                        if (isComposition && freq !== 'monthly') {
                            return sum + parseFloat(fm.amount || '0');
                        }
                        // Monthly transport: use route stop fee × 12
                        let transportAmount = parseFloat(fm.amount || '0');
                        if (student.transportRoute) {
                            transportAmount = parseFloat(student.transportRoute.monthly_fee || '0');
                            const stop = getStopFromRoute(student.transportRoute, student.transport_stop_id);
                            if (stop && parseFloat(stop.monthly_fee) > 0) transportAmount = parseFloat(stop.monthly_fee);
                        }
                        return sum + (transportAmount * 12);
                    }

                    // Use fee_frequency as source of truth; fall back to legacy name-based detection
                    const freq = fm.fee_frequency || '';
                    const isMonthly = freq === 'monthly' ||
                        (!freq && !isComposition && typeName.includes('tuition'));
                    return sum + (parseFloat(fm.amount || '0') * (isMonthly ? 12 : 1));
                }, 0);

                const cleared = reports
                    .filter((r) => {
                        if (r.student_id !== student.id) return false;
                        if (r.feeStructure?.fee_type_id && classFeeTypeIds.has(r.feeStructure.fee_type_id)) return true;
                        if (r.feeStructure?.session_id?.toString() === targetSessionId.toString()) return true;
                        if (r.fee_master_id && classFeesMasterIds.has(r.fee_master_id)) return true;
                        return false;
                    })
                    .reduce((sum, r) => sum + parseFloat(r.amount_paid || 0) + parseFloat(r.discount_amount || 0), 0);

                const studentDue = Math.max(0, payable - cleared);
                if (studentDue > 0) {
                    console.log(`   Student: ${student.name} (ID=${student.id}) in class ${student.Class?.name} (ID=${cId}): payable=${payable}, cleared=${cleared}, due=${studentDue}`);
                }
                return studentDue;
            };

            let totalFilteredDue = 0;
            students.forEach(s => {
                // Apply the proposed fees page filters:
                // 1. Exclude soft-deleted (deletedAt is not null)
                if (s.deletedAt !== null) return;
                
                // 2. Exclude inactive (status is not 'active')
                if (s.status !== 'active') return;

                // 3. Apply session filter matching the dashboard logic
                const studentSessionId = s.session_id;
                const isActiveSessionSelected = session.status === 'active';
                if (isActiveSessionSelected) {
                    if (studentSessionId !== null && studentSessionId !== session.id) {
                        return;
                    }
                } else {
                    if (studentSessionId !== session.id) {
                        return;
                    }
                }

                totalFilteredDue += calculateStudentDue(s, session.id);
            });

            console.log(`FEES PAGE LOGIC: totalFilteredDue=${totalFilteredDue}`);
            console.log('--------------------------------------------------');
        }

    } catch (err) {
        console.error(err);
    } finally {
        await sequelize.close();
    }
}

check();
