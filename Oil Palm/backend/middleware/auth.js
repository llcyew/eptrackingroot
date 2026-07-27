const jwt = require('jsonwebtoken');
const db = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('CRITICAL: JWT_SECRET environment variable is required. Set it in .env file.');
}

function verifyToken(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (_err) {
    return res.status(403).json({ message: 'Failed to authenticate token' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ message: 'Require admin role' });
  }
}

function requirePermission(moduleKey, action = 'view') {
  const actionColumnMap = {
    view: 'can_view',
    edit: 'can_edit',
    remove: 'can_remove'
  };

  const column = actionColumnMap[action];
  if (!column) throw new Error(`Unsupported permission action: ${action}`);

  return (req, res, next) => {
    if (req.user?.role === 'admin') return next();

    const row = db.prepare(
      `SELECT ${column} AS allowed FROM user_permissions WHERE user_id = ? AND module_key = ?`
    ).get(req.user?.id, moduleKey);

    if (row?.allowed) return next();
    return res.status(403).json({ message: 'Insufficient permissions' });
  };
}

module.exports = { verifyToken, requireAdmin, requirePermission };
