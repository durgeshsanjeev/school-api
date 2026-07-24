const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });

router.use(authenticateToken);

router.get('/', studentController.getAllStudents);
router.get('/next-universal-code', studentController.previewUniversalCode);
router.get('/next-numbers', studentController.previewNextNumbers);
router.get('/check-uniqueness', studentController.checkUniqueness);
router.get('/search', studentController.searchStudents);
router.get('/udise-export', studentController.exportUdiseCsv);
router.get('/:id', studentController.getStudentById);
router.get('/:id/siblings', studentController.getSiblings);
router.post('/import', authorizeRoles('super_admin', 'school_admin', 'owner', 'staff'), upload.single('file'), studentController.bulkImport);
router.post('/import-photos', authorizeRoles('super_admin', 'school_admin', 'owner', 'staff'), upload.single('file'), studentController.bulkImportPhotos);
router.post('/backfill-universal-codes', authorizeRoles('super_admin', 'owner', 'school_admin'), studentController.backfillUniversalCodes);
router.post('/promote', authorizeRoles('super_admin', 'owner', 'school_admin'), studentController.promoteStudents);
router.post('/', authorizeRoles('super_admin', 'school_admin', 'owner', 'staff', 'teacher'), studentController.createStudent);
router.put('/:id', authorizeRoles('super_admin', 'school_admin', 'owner', 'staff', 'teacher', 'student', 'parent'), studentController.updateStudent);
router.delete('/:id', authorizeRoles('super_admin', 'school_admin', 'owner', 'staff', 'teacher'), studentController.deleteStudent);

module.exports = router;
