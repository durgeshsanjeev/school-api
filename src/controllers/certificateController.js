const Certificate = require('../models/Certificate');
const Student = require('../models/Student');
const Class = require('../models/Class');
const Section = require('../models/Section');

exports.issueCertificate = async (req, res) => {
    try {
        const {
            school_id,
            student_id,
            type,
            issue_date,
            reason,
            achievement,
            signatory_name,
            signatory_title,
            footer_note
        } = req.body;

        const certificate = await Certificate.create({
            school_id,
            student_id,
            type,
            issue_date,
            reason,
            achievement,
            signatory_name,
            signatory_title,
            footer_note,
            created_by: req.user.id
        });

        return res.status(201).json({ message: 'Certificate issued successfully', certificate });
    } catch (error) {
        console.error('Error issuing certificate:', error);
        return res.status(500).json({ error: 'Failed to issue certificate' });
    }
};

exports.getIssuedCertificates = async (req, res) => {
    try {
        const { school_id } = req.query;
        if (!school_id) {
            return res.status(400).json({ error: 'school_id is required' });
        }

        const certificates = await Certificate.findAll({
            where: { school_id },
            include: [
                {
                    model: Student,
                    attributes: ['id', 'name', 'admission_number', 'father_name'],
                    include: [
                        { model: Class, attributes: ['name'] },
                        { model: Section, attributes: ['name'] }
                    ]
                }
            ],
            order: [['created_at', 'DESC']]
        });

        return res.status(200).json(certificates);
    } catch (error) {
        console.error('Error fetching certificates:', error);
        return res.status(500).json({ error: 'Failed to fetch certificates' });
    }
};
