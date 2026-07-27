const express = require('express');
const router = express.Router();
const stockController = require('../controllers/stockController');
const netlifyReadController = require('../controllers/netlifyReadController');
const { verifyToken, requirePermission } = require('../middleware/auth');

router.get('/history', verifyToken, requirePermission('stock_movement', 'view'), netlifyReadController.enabled ? netlifyReadController.getStockHistory : stockController.getHistory);
router.post('/buy', verifyToken, requirePermission('stock_movement', 'edit'), stockController.buy);
router.post('/move', verifyToken, requirePermission('stock_movement', 'edit'), stockController.move);
router.patch('/history/:id', verifyToken, requirePermission('stock_movement', 'edit'), stockController.updateHistory);
router.delete('/history/:id', verifyToken, requirePermission('stock_movement', 'remove'), stockController.deleteHistory);

module.exports = router;
