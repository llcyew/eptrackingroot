const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const netlifyReadController = require('../controllers/netlifyReadController');
const { verifyToken, requireAdmin } = require('../middleware/auth');

router.post('/register', authController.register);
router.post('/login', netlifyReadController.enabled ? netlifyReadController.login : authController.login);
router.get('/me', verifyToken, netlifyReadController.enabled ? netlifyReadController.me : authController.me);
router.get('/pending-users', verifyToken, requireAdmin, authController.listPendingUsers);
router.patch('/approve/:id', verifyToken, requireAdmin, authController.approveUser);
router.delete('/pending-users/:id', verifyToken, requireAdmin, authController.removePendingUser);
router.get('/users', verifyToken, requireAdmin, authController.listUsers);
router.get('/permissions/:id', verifyToken, requireAdmin, authController.getUserPermissions);
router.put('/permissions/:id', verifyToken, requireAdmin, authController.updateUserPermissions);
router.delete('/users/:id', verifyToken, requireAdmin, authController.removeUser);

module.exports = router;
