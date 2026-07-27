const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const netlifyReadController = require('../controllers/netlifyReadController');
const { verifyToken, requirePermission } = require('../middleware/auth');

router.get('/', verifyToken, requirePermission('inventory', 'view'), netlifyReadController.enabled ? netlifyReadController.getInventory : inventoryController.getAll);
router.get('/:id', verifyToken, requirePermission('inventory', 'view'), inventoryController.getOne);
router.post('/', verifyToken, requirePermission('inventory', 'edit'), inventoryController.create);
router.put('/:id', verifyToken, requirePermission('inventory', 'edit'), inventoryController.update);
router.delete('/:id', verifyToken, requirePermission('inventory', 'remove'), inventoryController.delete);

module.exports = router;
