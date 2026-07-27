const express = require('express');
const router = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');
const systemController = require('../controllers/systemController');

router.post('/backup/desktop', verifyToken, requireAdmin, systemController.createDesktopBackup);
router.get('/backup/desktop/list', verifyToken, requireAdmin, systemController.listDesktopBackups);
router.post('/backup/desktop/restore', verifyToken, requireAdmin, systemController.restoreDesktopBackup);

module.exports = router;
