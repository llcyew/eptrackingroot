const express = require('express');
const router = express.Router();
const fieldController = require('../controllers/fieldController');
const netlifyReadController = require('../controllers/netlifyReadController');
const { verifyToken, requirePermission } = require('../middleware/auth');

router.get('/overview', verifyToken, requirePermission('field_management', 'view'), netlifyReadController.enabled ? netlifyReadController.getFieldOverview : fieldController.getOverview);
router.get('/stats', verifyToken, requirePermission('field_management', 'view'), netlifyReadController.enabled ? netlifyReadController.getFieldStats : fieldController.getStats);
router.get('/hierarchy', verifyToken, requirePermission('field_management', 'view'), netlifyReadController.enabled ? netlifyReadController.getFieldHierarchy : fieldController.getHierarchy);

router.get('/estates', verifyToken, requirePermission('field_management', 'view'), netlifyReadController.enabled ? netlifyReadController.getFieldEstates : fieldController.getEstates);
router.post('/estates', verifyToken, requirePermission('field_management', 'edit'), fieldController.createEstate);
router.put('/estates/:id', verifyToken, requirePermission('field_management', 'edit'), fieldController.updateEstate);
router.delete('/estates/:id', verifyToken, requirePermission('field_management', 'remove'), fieldController.deleteEstate);

router.get('/blocks', verifyToken, requirePermission('field_management', 'view'), netlifyReadController.enabled ? netlifyReadController.getFieldBlocks : fieldController.getBlocks);
router.post('/blocks', verifyToken, requirePermission('field_management', 'edit'), fieldController.createBlock);
router.put('/blocks/:id', verifyToken, requirePermission('field_management', 'edit'), fieldController.updateBlock);
router.delete('/blocks/:id', verifyToken, requirePermission('field_management', 'remove'), fieldController.deleteBlock);

router.get('/plots', verifyToken, requirePermission('field_management', 'view'), netlifyReadController.enabled ? netlifyReadController.getFieldPlots : fieldController.getPlots);
router.post('/plots', verifyToken, requirePermission('field_management', 'edit'), fieldController.createPlot);
router.put('/plots/:id', verifyToken, requirePermission('field_management', 'edit'), fieldController.updatePlot);
router.delete('/plots/:id', verifyToken, requirePermission('field_management', 'remove'), fieldController.deletePlot);

module.exports = router;
