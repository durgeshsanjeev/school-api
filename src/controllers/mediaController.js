const path = require('path');
const fs = require('fs');

let sharp;
try {
    sharp = require('sharp');
} catch (e) {
    console.warn('Sharp module not found. Image conversion/optimization will be skipped.');
}

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../../upload');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

exports.uploadMedia = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        const timestamp = Date.now();
        const safeName = path.parse(req.file.originalname).name.replace(/[^a-z0-9]/gi, '_').toLowerCase();

        let filename;
        let outputPath;

        if (sharp) {
            // Convert to AVIF if sharp is available
            filename = `${safeName}_${timestamp}.avif`;
            outputPath = path.join(uploadDir, filename);
            await sharp(req.file.buffer)
                .avif({ quality: 60 })
                .toFile(outputPath);
        } else {
            // Fallback: Save original file
            const ext = path.parse(req.file.originalname).ext || '.jpg'; // default to jpg if no ext
            filename = `${safeName}_${timestamp}${ext}`;
            outputPath = path.join(uploadDir, filename);
            fs.writeFileSync(outputPath, req.file.buffer);
        }

        const protocol = req.protocol;
        const host = req.get('host');
        const fileUrl = `${protocol}://${host}/uploads/${filename}`;

        res.json({
            message: 'File uploaded successfully',
            url: fileUrl,
            filename: filename,
            meta: {
                originalName: req.file.originalname,
                mimetype: sharp ? 'image/avif' : req.file.mimetype
            }
        });

    } catch (error) {
        console.error('Media upload error:', error);
        res.status(500).json({ message: 'Failed to process image', error: error.message });
    }
};
