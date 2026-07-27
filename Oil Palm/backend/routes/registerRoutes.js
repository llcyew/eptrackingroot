const express = require('express');
const router = express.Router();
const registerController = require('../controllers/registerController');
const netlifyReadController = require('../controllers/netlifyReadController');
const { verifyToken, requirePermission } = require('../middleware/auth');

router.get('/', verifyToken, requirePermission('register_master', 'view'), netlifyReadController.enabled ? netlifyReadController.getRegisters : registerController.getAll);
router.post('/', verifyToken, requirePermission('register_master', 'edit'), registerController.create);
router.delete('/:id', verifyToken, requirePermission('register_master', 'remove'), registerController.remove);

module.exports = router;
