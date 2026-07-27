const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const uploadController = require('../controllers/uploadController');
const { verifyToken, requirePermission } = require('../middleware/auth');

// Multer Config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error("Error: File upload only supports the following filetypes - " + filetypes));
  }
});

router.post('/', verifyToken, requirePermission('inventory', 'edit'), upload.single('image'), uploadController.uploadImage);
router.post('/movement', verifyToken, requirePermission('stock_movement', 'edit'), upload.single('image'), uploadController.uploadMovementProof);
router.delete('/:id', verifyToken, requirePermission('inventory', 'remove'), uploadController.deleteImage);

module.exports = router;
