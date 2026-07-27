const express = require('express');
const router = express.Router();
const moduleController = require('../controllers/moduleController');
const netlifyReadController = require('../controllers/netlifyReadController');
const { verifyToken, requireAdmin } = require('../middleware/auth');

router.get('/', verifyToken, netlifyReadController.enabled ? netlifyReadController.getModules : moduleController.getModules);
router.put('/:id', verifyToken, requireAdmin, moduleController.updateModule);

module.exports = router;
