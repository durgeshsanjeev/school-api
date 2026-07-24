
// ============ DISTRICT OPERATIONS ============

exports.getAllDistricts = async (req, res) => {
    try {
        const { state_id } = req.query;
        const where = {};
        if (state_id) where.state_id = state_id;

        const districts = await District.findAll({
            where,
            order: [['name', 'ASC']]
        });
        res.json(districts);
    } catch (error) {
        console.error('Get districts error:', error);
        res.status(500).json({ message: 'Failed to fetch districts' });
    }
};

exports.createDistrict = async (req, res) => {
    try {
        const { name, state_id } = req.body;
        if (!name) return res.status(400).json({ message: 'District name is required' });

        const district = await District.create({ name, state_id: state_id || null, status: 'active' });
        res.status(201).json({ message: 'District created successfully', district });
    } catch (error) {
        console.error('Create district error:', error);
        res.status(500).json({ message: 'Failed to create district' });
    }
};

exports.updateDistrict = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, state_id, status } = req.body;

        const district = await District.findByPk(id);
        if (!district) return res.status(404).json({ message: 'District not found' });

        await district.update({ name, state_id, status });
        res.json({ message: 'District updated successfully', district });
    } catch (error) {
        console.error('Update district error:', error);
        res.status(500).json({ message: 'Failed to update district' });
    }
};

exports.deleteDistrict = async (req, res) => {
    try {
        const { id } = req.params;
        const district = await District.findByPk(id);
        if (!district) return res.status(404).json({ message: 'District not found' });

        await district.destroy();
        res.json({ message: 'District deleted successfully' });
    } catch (error) {
        console.error('Delete district error:', error);
        res.status(500).json({ message: 'Failed to delete district' });
    }
};

// ============ PINCODE OPERATIONS ============

exports.getAllPincodes = async (req, res) => {
    try {
        const { city_id } = req.query;
        const where = {};
        if (city_id) where.city_id = city_id;

        const pincodes = await Pincode.findAll({
            where,
            order: [['code', 'ASC']]
        });
        res.json(pincodes);
    } catch (error) {
        console.error('Get pincodes error:', error);
        res.status(500).json({ message: 'Failed to fetch pincodes' });
    }
};

exports.createPincode = async (req, res) => {
    try {
        const { code, city_id, area } = req.body;
        if (!code) return res.status(400).json({ message: 'Pin code is required' });

        const pincode = await Pincode.create({ code, city_id: city_id || null, area, status: 'active' });
        res.status(201).json({ message: 'Pincode created successfully', pincode });
    } catch (error) {
        console.error('Create pincode error:', error);
        res.status(500).json({ message: 'Failed to create pincode' });
    }
};

exports.updatePincode = async (req, res) => {
    try {
        const { id } = req.params;
        const { code, city_id, area, status } = req.body;

        const pincode = await Pincode.findByPk(id);
        if (!pincode) return res.status(404).json({ message: 'Pincode not found' });

        await pincode.update({ code, city_id, area, status });
        res.json({ message: 'Pincode updated successfully', pincode });
    } catch (error) {
        console.error('Update pincode error:', error);
        res.status(500).json({ message: 'Failed to update pincode' });
    }
};

exports.deletePincode = async (req, res) => {
    try {
        const { id } = req.params;
        const pincode = await Pincode.findByPk(id);
        if (!pincode) return res.status(404).json({ message: 'Pincode not found' });

        await pincode.destroy();
        res.json({ message: 'Pincode deleted successfully' });
    } catch (error) {
        console.error('Delete pincode error:', error);
        res.status(500).json({ message: 'Failed to delete pincode' });
    }
};
