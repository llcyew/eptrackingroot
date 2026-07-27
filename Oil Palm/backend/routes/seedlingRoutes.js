const express = require('express');
const router = express.Router();
const seedlingController = require('../controllers/seedlingController');
const netlifyReadController = require('../controllers/netlifyReadController');
const { verifyToken, requirePermission } = require('../middleware/auth');

// Statistics
router.get('/overview', verifyToken, requirePermission('seedling_tracking', 'view'), netlifyReadController.enabled ? netlifyReadController.getSeedlingOverview : seedlingController.getOverview);
router.get('/stats', verifyToken, requirePermission('seedling_tracking', 'view'), netlifyReadController.enabled ? netlifyReadController.getSeedlingStats : seedlingController.getStats);

// Orders
router.get('/orders', verifyToken, requirePermission('seedling_tracking', 'view'), seedlingController.getOrders);

// Stock
router.get('/stock', verifyToken, requirePermission('seedling_tracking', 'view'), netlifyReadController.enabled ? netlifyReadController.getSeedlingStock : seedlingController.getStock);

// Movements
router.post('/in', verifyToken, requirePermission('seedling_tracking', 'edit'), seedlingController.recordIn);
router.post('/out', verifyToken, requirePermission('seedling_tracking', 'edit'), seedlingController.recordOut);

// Plantings & History
router.get('/plantings', verifyToken, requirePermission('seedling_tracking', 'view'), seedlingController.getPlantings);
router.get('/transactions', verifyToken, requirePermission('seedling_tracking', 'view'), netlifyReadController.enabled ? netlifyReadController.getSeedlingTransactions : seedlingController.getTransactionHistory);
router.patch('/transactions/:id', verifyToken, requirePermission('seedling_tracking', 'edit'), seedlingController.updateTransactionHistory);
router.delete('/transactions/:id', verifyToken, requirePermission('seedling_tracking', 'edit'), seedlingController.deleteTransactionHistory);
router.get('/anomalies', verifyToken, requirePermission('seedling_tracking', 'view'), netlifyReadController.enabled ? netlifyReadController.getSeedlingAnomalies : seedlingController.getSupplyAnomalies);

module.exports = router;
