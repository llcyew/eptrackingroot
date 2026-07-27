const express = require('express');
const router = express.Router();
const logController = require('../controllers/logController');
const { verifyToken, requireAdmin } = require('../middleware/auth');

router.get('/', verifyToken, logController.getLogs);
router.delete('/', verifyToken, requireAdmin, logController.clearLogs);

module.exports = router;
