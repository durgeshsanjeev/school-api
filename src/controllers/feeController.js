const FeeType = require('../models/FeeType');
const FeeMaster = require('../models/FeeMaster');
const FeePayment = require('../models/FeePayment');
const Class = require('../models/Class');
const Session = require('../models/Session');
const Student = require('../models/Student');
const User = require('../models/User'); // Import User for collected_by
const SiblingDiscount = require('../models/SiblingDiscount');
const { Op } = require('sequelize');

const getStopFromRoute = (route, stopId) => {
    if (!route || !route.stops || stopId === null || stopId === undefined || stopId === '') return null;
    const stops = typeof route.stops === 'string'
        ? JSON.parse(route.stops)
        : (route.stops || []);
    if (!Array.isArray(stops)) return null;

    const byId = stops.find(s => s.id !== undefined && String(s.id) === String(stopId));
    if (byId) return byId;

    const byName = stops.find(s => s.name && String(s.name) === String(stopId));
    if (byName) return byName;

    const idx = parseInt(stopId);
    if (!isNaN(idx) && idx >= 0 && idx < stops.length) {
        return stops[idx];
    }
    return null;
};


// Fee Types
exports.getFeeTypes = async (req, res) => {
    try {
        const school_id = req.user.school_id;
        if (!school_id) return res.status(400).json({ message: 'School ID missing' });

        let feeTypes = await FeeType.findAll({
            where: { school_id },
            order: [['name', 'ASC']]
        });

        const hasTuition = feeTypes.some(f => f.name.toLowerCase().includes('tuition'));
        if (!hasTuition) {
            const tuitionFee = await FeeType.create({
                name: 'Tuition Fee',
                description: 'Standard tuition fee',
                school_id: parseInt(school_id)
            });
            feeTypes.push(tuitionFee);
            feeTypes.sort((a, b) => a.name.localeCompare(b.name));
        }

        res.json(feeTypes);
    } catch (error) {
        console.error('Get Fee Types Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.createFeeType = async (req, res) => {
    try {
        const { name, description } = req.body;
        const school_id = req.user.school_id;

        if (!school_id) {
            return res.status(400).json({ message: 'Unauthorized: Missing school_id' });
        }
        if (!name) {
            return res.status(400).json({ message: 'Name is required' });
        }

        const feeType = await FeeType.create({
            name,
            description,
            school_id: parseInt(school_id)
        });
        res.status(201).json(feeType);
    } catch (error) {
        console.error('Create Fee Type Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.updateFeeType = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description } = req.body;
        const school_id = req.user.school_id;

        const feeType = await FeeType.findOne({ where: { id, school_id } });
        if (!feeType) return res.status(404).json({ message: 'Fee type not found' });

        await feeType.update({ name, description });
        res.json(feeType);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.deleteFeeType = async (req, res) => {
    try {
        const { id } = req.params;
        const school_id = req.user.school_id;

        const feeType = await FeeType.findOne({ where: { id, school_id } });
        if (!feeType) return res.status(404).json({ message: 'Fee type not found' });

        // Check if being used in FeeMaster
        const inUse = await FeeMaster.findOne({ where: { fee_type_id: id } });
        if (inUse) return res.status(400).json({ message: 'Cannot delete: Fee type is assigned to a class structure' });

        await feeType.destroy();
        res.json({ message: 'Fee type deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Fee Master
exports.getFeeMaster = async (req, res) => {
    try {
        const school_id = req.user.school_id;
        if (!school_id) return res.status(400).json({ message: 'School ID missing' });

        const feeMasters = await FeeMaster.findAll({
            where: { school_id },
            include: [
                { model: FeeType, as: 'feeType', attributes: ['name'] },
                { model: Class, as: 'classDetails', attributes: ['name'] },
                { model: Session, as: 'sessionDetails', attributes: ['session_code'] }
            ]
        });
        res.json(feeMasters);
    } catch (error) {
        console.error('Get Fee Master Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.createFeeMaster = async (req, res) => {
    try {
        const { fee_type_id, class_id, session_id, amount, fee_frequency } = req.body;
        const school_id = req.user.school_id;

        if (!school_id) return res.status(400).json({ message: 'School ID missing' });

        // Check if a fee structure already exists for this class, type and session
        const [feeMaster, created] = await FeeMaster.findOrCreate({
            where: {
                fee_type_id: parseInt(fee_type_id),
                class_id: parseInt(class_id),
                session_id: parseInt(session_id),
                school_id: parseInt(school_id)
            },
            defaults: {
                amount: parseFloat(amount),
                fee_frequency: fee_frequency || 'monthly'
            }
        });

        if (!created) {
            await feeMaster.update({ amount: parseFloat(amount), fee_frequency: fee_frequency || 'monthly' });
        }
        
        res.status(201).json(feeMaster);
    } catch (error) {
        console.error('Create Fee Master Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.updateFeeMaster = async (req, res) => {
    try {
        const { id } = req.params;
        const { fee_type_id, class_id, session_id, amount, fee_frequency } = req.body;
        const school_id = req.user.school_id;

        const feeMaster = await FeeMaster.findOne({ where: { id, school_id } });
        if (!feeMaster) return res.status(404).json({ message: 'Fee structure not found' });

        await feeMaster.update({
            fee_type_id: parseInt(fee_type_id),
            class_id: parseInt(class_id),
            session_id: parseInt(session_id),
            amount: parseFloat(amount),
            fee_frequency: fee_frequency || feeMaster.fee_frequency || 'monthly'
        });
        res.json(feeMaster);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.deleteFeeMaster = async (req, res) => {
    try {
        const { id } = req.params;
        const school_id = req.user.school_id;

        const feeMaster = await FeeMaster.findOne({ where: { id, school_id } });
        if (!feeMaster) return res.status(404).json({ message: 'Fee structure not found' });

        // Check if payments exist
        const hasPayments = await FeePayment.findOne({ where: { fee_master_id: id } });
        if (hasPayments) return res.status(400).json({ message: 'Cannot delete: Payments have already been collected for this structure' });

        await feeMaster.destroy();
        res.json({ message: 'Fee structure deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Fee Collection
exports.getStudentFees = async (req, res) => {
    try {
        const { student_id } = req.params;
        const school_id = req.user.school_id;

        const TransportRoute = require('../models/TransportRoute');

        const student = await Student.findByPk(student_id, {
            include: [
                { model: Class, attributes: ['id', 'name'] },
                { model: TransportRoute, as: 'transportRoute' }
            ],
            paranoid: false // Match student list behavior which includes soft-deleted records for admins
        });

        if (!student) {
            console.log(`[getStudentFees] Student ID ${student_id} not found`);
            return res.status(404).json({ message: 'Student not found' });
        }

        // Authorization check
        if (student.school_id !== school_id && req.user.role !== 'super_admin') {
            return res.status(403).json({ message: 'Unauthorized: Student belongs to another school' });
        }

        // Get session ID: Priority 1. Query Param, 2. Active Session, 3. Student's session
        let sessionId = req.query.session_id;
        
        if (!sessionId) {
            const activeSession = await Session.findOne({ where: { school_id, status: 'active' } });
            sessionId = activeSession ? activeSession.id : student.session_id;
        }

        // Get applicable fees for student's class and current session
        let feeMasters = await FeeMaster.findAll({
            where: {
                class_id: student.class_id,
                school_id: school_id,
                session_id: sessionId
            },
            include: [
                { model: FeeType, as: 'feeType', attributes: ['name'] },
                { model: Session, as: 'sessionDetails', attributes: ['session_code'] },
                {
                    model: FeePayment, as: 'payments',
                    where: { student_id },
                    required: false
                }
            ]
        });

        // Ensure Transport Fee exists if student has transport
        if (student.transportRoute) {
            const hasTransportFee = feeMasters.some(fm => fm.feeType?.name?.toLowerCase().includes('transport'));

            if (!hasTransportFee) {
                // transport fee structure missing, let's try to find/create it to ensure collection is possible
                let transportFeeType = await FeeType.findOne({
                    where: {
                        school_id,
                        name: { [Op.like]: '%Transport%' }
                    }
                });

                if (!transportFeeType) {
                    transportFeeType = await FeeType.create({
                        name: 'Transport Fee',
                        description: 'System generated transport fee',
                        school_id
                    });
                }

                // Get Active Session (or fallback to student's session)
                const activeSession = await Session.findOne({ where: { school_id, status: 'active' } });
                const sessionId = activeSession ? activeSession.id : student.session_id;

                if (sessionId) {
                    const [transportFeeMaster] = await FeeMaster.findOrCreate({
                        where: {
                            school_id,
                            class_id: student.class_id,
                            fee_type_id: transportFeeType.id,
                            session_id: sessionId
                        },
                        defaults: {
                            amount: 0 // Will be overridden dynamically
                        }
                    });

                    // Re-fetch to get includes (FeeType, Payments)
                    const fullTransportFeeMaster = await FeeMaster.findByPk(transportFeeMaster.id, {
                        include: [
                            { model: FeeType, as: 'feeType', attributes: ['name'] },
                            { model: Session, as: 'sessionDetails', attributes: ['session_code'] },
                            {
                                model: FeePayment, as: 'payments',
                                where: { student_id },
                                required: false
                            }
                        ]
                    });

                    if (fullTransportFeeMaster) {
                        feeMasters.push(fullTransportFeeMaster);
                    }
                }
            }
        }

        // Dynamic adjustment for Transport Fees
        feeMasters = feeMasters.map(fm => {
            const fmData = fm.toJSON();
            const typeName = fmData.feeType?.name?.toLowerCase();

            if (typeName && typeName.includes('transport')) {
                // If student has transport route, use its fee. Else 0.
                // If student has transport route, use its fee. Else 0.
                if (student.transportRoute) {
                    let amount = parseFloat(student.transportRoute.monthly_fee || 0);

                    // Check if student has a specific stop assigned
                    if (student.transport_stop_id !== null && student.transport_stop_id !== undefined && student.transport_stop_id !== '' && student.transportRoute.stops) {
                        const stop = getStopFromRoute(student.transportRoute, student.transport_stop_id);
                        if (stop) {
                            const stopFee = parseFloat(stop.monthly_fee);
                            if (!isNaN(stopFee) && stopFee > 0) {
                                amount = stopFee;
                            }
                        }
                    }

                    fmData.amount = amount;
                }
            }
            return fmData;
        });

        res.json(feeMasters);
    } catch (error) {
        console.error('Get Student Fees Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getFamilyFees = async (req, res) => {
    try {
        const { family_id } = req.params;
        const school_id = req.user.school_id;

        const students = await Student.findAll({
            where: {
                [Op.or]: [
                    { family_id: family_id },
                    { id: family_id } // In case family_id is the primary student id
                ],
                school_id: school_id
            },
            include: [{ model: Class, attributes: ['id', 'name'] }],
            paranoid: false // Consistent with student list
        });

        const familyFees = await Promise.all(students.map(async (student) => {
            const fees = await FeeMaster.findAll({
                where: {
                    class_id: student.class_id,
                    school_id: school_id
                },
                include: [
                    { model: FeeType, as: 'feeType', attributes: ['name'] },
                    { model: Session, as: 'sessionDetails', attributes: ['session_code'] },
                    {
                        model: FeePayment, as: 'payments',
                        where: { student_id: student.id },
                        required: false
                    }
                ]
            });
            return {
                student_id: student.id,
                student_name: student.name,
                class_name: student.Class?.name,
                fees: fees
            };
        }));

        res.json(familyFees);
    } catch (error) {
        console.error('Get Family Fees Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getFeeDiscounts = async (req, res) => {
    try {
        const school_id = req.user.school_id;
        const discounts = await require('../models/FeeDiscount').findAll({
            where: { school_id },
            order: [['createdAt', 'DESC']]
        });
        res.json(discounts);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.createFeeDiscount = async (req, res) => {
    try {
        const { name, code, type, value, description } = req.body;
        const school_id = req.user.school_id;

        const discount = await require('../models/FeeDiscount').create({
            name,
            code,
            type,
            value,
            description,
            school_id
        });

        res.status(201).json(discount);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.deleteFeeDiscount = async (req, res) => {
    try {
        const { id } = req.params;
        const school_id = req.user.school_id;

        const FeeDiscount = require('../models/FeeDiscount');
        await FeeDiscount.destroy({ where: { id, school_id } });
        res.json({ message: 'Discount deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Sibling Discounts
exports.getSiblingDiscounts = async (req, res) => {
    try {
        const school_id = req.user.school_id;
        const discounts = await SiblingDiscount.findAll({
            where: { school_id },
            order: [['child_count', 'ASC']]
        });
        res.json(discounts);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.createOrUpdateSiblingDiscount = async (req, res) => {
    try {
        const { child_count, discount_type, discount_value } = req.body;
        const school_id = req.user.school_id;

        if (!school_id) return res.status(400).json({ message: 'School ID missing' });

        const [discount, created] = await SiblingDiscount.findOrCreate({
            where: { school_id, child_count },
            defaults: { discount_type, discount_value }
        });

        if (!created) {
            await discount.update({ discount_type, discount_value });
        }

        res.status(201).json(discount);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.deleteSiblingDiscount = async (req, res) => {
    try {
        const { id } = req.params;
        const school_id = req.user.school_id;
        if (!school_id) return res.status(400).json({ message: 'School ID missing' });

        await SiblingDiscount.destroy({ where: { id, school_id } });
        res.json({ message: 'Sibling discount deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.resetSiblingDiscounts = async (req, res) => {
    try {
        const school_id = req.user.school_id;
        if (!school_id) return res.status(400).json({ message: 'School ID missing' });

        // Delete all sibling discounts for this school
        await SiblingDiscount.destroy({ where: { school_id } });
        res.json({ message: 'All sibling discounts reset successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.collectFee = async (req, res) => {
    try {
        const { student_id, fee_master_id, amount_paid, discount_amount, coupon_code, payment_mode, transaction_id, remarks, month, year } = req.body;
        const school_id = req.user.school_id;

        if (!school_id) return res.status(400).json({ message: 'School ID missing' });

        const payment = await FeePayment.create({
            student_id: parseInt(student_id),
            fee_master_id: parseInt(fee_master_id),
            amount_paid: parseFloat(amount_paid),
            discount_amount: discount_amount ? parseFloat(discount_amount) : 0,
            coupon_code: coupon_code || null,
            payment_mode,
            transaction_id,
            remarks,
            school_id: parseInt(school_id),
            status: 'paid',
            month: month ? parseInt(month) : null,
            year: year ? parseInt(year) : null,
            collected_by: req.user ? req.user.id : null
        });

        res.status(201).json(payment);
    } catch (error) {
        console.error('Collect Fee Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

exports.getFeeReports = async (req, res) => {
    try {
        const school_id = req.user.school_id;
        const { startDate, endDate, student_id } = req.query;
        if (!school_id) return res.status(400).json({ message: 'School ID missing' });

        const where = { school_id };
        if (startDate && endDate) {
            where.createdAt = {
                [Op.between]: [new Date(startDate), new Date(endDate)]
            };
        }
        if (student_id) {
            where.student_id = student_id;
        }

        const payments = await FeePayment.findAll({
            where,
            include: [
                { model: Student, attributes: ['name', 'admission_number', 'class_id', 'family_id'] },
                {
                    model: FeeMaster, as: 'feeStructure',
                    include: [{ model: FeeType, as: 'feeType', attributes: ['name'] }]
                },
                { model: User, as: 'collector', attributes: ['username', 'name', 'role'] }
            ],
            order: [['createdAt', 'DESC']],
            limit: req.query.limit ? parseInt(req.query.limit) : undefined
        });
        res.json(payments);
    } catch (error) {
        console.error('Get Fee Reports Error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};
