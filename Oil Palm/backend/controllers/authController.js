const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('CRITICAL: JWT_SECRET environment variable is required. Set it in .env file.');
}

const MODULE_KEYS = ['inventory', 'stock_movement', 'register_master', 'seedling_tracking', 'field_management'];

function ensurePermissionRows(userId, role = 'staff') {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO user_permissions (user_id, module_key, can_view, can_edit, can_remove)
    VALUES (?, ?, ?, ?, ?)
  `);

  MODULE_KEYS.forEach((moduleKey) => {
    if (role === 'admin') {
      insert.run(userId, moduleKey, 1, 1, 1);
    } else {
      insert.run(userId, moduleKey, 1, 0, 0);
    }
  });
}

function getUserPermissions(userId) {
  ensurePermissionRows(userId);
  const rows = db.prepare(`
    SELECT module_key, can_view, can_edit, can_remove
    FROM user_permissions
    WHERE user_id = ?
    ORDER BY module_key ASC
  `).all(userId);

  const permissions = {};
  rows.forEach((row) => {
    permissions[row.module_key] = {
      view: !!row.can_view,
      edit: !!row.can_edit,
      remove: !!row.can_remove
    };
  });
  return permissions;
}

exports.register = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Missing credentials' });
  if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });

  const cleanedUsername = username.trim();
  if (!cleanedUsername) return res.status(400).json({ message: 'Username is required' });

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(cleanedUsername);
  if (existing) return res.status(409).json({ message: 'Username already exists' });

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (username, password_hash, role, approved) VALUES (?, ?, ?, ?)').run(
    cleanedUsername,
    hash,
    'staff',
    0
  );
  ensurePermissionRows(result.lastInsertRowid, 'staff');

  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    null,
    'USER_REGISTERED',
    `New user registration pending approval: ${cleanedUsername}.`
  );

  res.status(201).json({ message: 'Registration submitted. Wait for admin approval before login.' });
};

exports.login = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Missing credentials' });

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });

  if (!user.approved) return res.status(403).json({ message: 'Account pending admin approval' });

  const isMatch = bcrypt.compareSync(password, user.password_hash);
  if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    user.id,
    'USER_LOGIN',
    `User ${username} logged in.`
  );

  res.json({
    token,
    user: { id: user.id, username: user.username, role: user.role, permissions: getUserPermissions(user.id) }
  });
};

exports.me = (req, res) => {
  const user = db.prepare('SELECT id, username, role, approved FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ ...user, permissions: getUserPermissions(user.id) });
};

exports.listPendingUsers = (req, res) => {
  const users = db.prepare(`
    SELECT id, username, role, approved, created_at
    FROM users
    WHERE approved = 0
    ORDER BY created_at ASC
  `).all();
  res.json(users);
};

exports.approveUser = (req, res) => {
  const { id } = req.params;
  const user = db.prepare('SELECT id, username, role, approved FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (user.approved) return res.json({ message: 'User already approved' });

  db.prepare('UPDATE users SET approved = 1 WHERE id = ?').run(id);
  ensurePermissionRows(user.id, user.role);

  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'USER_APPROVED',
    `Approved user account: ${user.username}.`
  );

  res.json({ message: 'User approved' });
};

exports.removePendingUser = (req, res) => {
  const { id } = req.params;
  const user = db.prepare('SELECT id, username, approved FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (user.approved) return res.status(400).json({ message: 'Only pending users can be removed here' });

  try {
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM logs WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM stock_movements WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM user_permissions WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
    });
    tx();
  } catch (err) {
    return res.status(500).json({ message: 'Failed to remove pending user', error: err.message });
  }

  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'USER_PENDING_REMOVED',
    `Removed pending account: ${user.username}.`
  );

  res.json({ message: 'Pending user removed' });
};

exports.listUsers = (req, res) => {
  const users = db.prepare(`
    SELECT id, username, role, approved, created_at
    FROM users
    ORDER BY created_at DESC
  `).all();
  const data = users.map((user) => ({ ...user, permissions: getUserPermissions(user.id) }));
  res.json(data);
};

exports.getUserPermissions = (req, res) => {
  const { id } = req.params;
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ user_id: Number(id), permissions: getUserPermissions(Number(id)) });
};

exports.updateUserPermissions = (req, res) => {
  const { id } = req.params;
  const { permissions } = req.body;
  const user = db.prepare('SELECT id, username, role FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (user.role === 'admin') return res.status(400).json({ message: 'Admin permissions are fixed' });
  if (!permissions || typeof permissions !== 'object') return res.status(400).json({ message: 'Invalid permission payload' });

  const upsert = db.prepare(`
    INSERT INTO user_permissions (user_id, module_key, can_view, can_edit, can_remove)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, module_key)
    DO UPDATE SET can_view = excluded.can_view, can_edit = excluded.can_edit, can_remove = excluded.can_remove
  `);

  MODULE_KEYS.forEach((moduleKey) => {
    const modulePermissions = permissions[moduleKey] || {};
    upsert.run(
      user.id,
      moduleKey,
      modulePermissions.view ? 1 : 0,
      modulePermissions.edit ? 1 : 0,
      modulePermissions.remove ? 1 : 0
    );
  });

  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'USER_PERMISSIONS_UPDATED',
    `Permissions updated for user: ${user.username}.`
  );

  res.json({ message: 'Permissions updated', permissions: getUserPermissions(user.id) });
};

exports.removeUser = (req, res) => {
  const { id } = req.params;
  const user = db.prepare('SELECT id, username, role FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (user.role === 'admin') return res.status(400).json({ message: 'Admin account cannot be removed' });
  if (Number(req.user.id) === Number(id)) return res.status(400).json({ message: 'You cannot remove your own account' });

  try {
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM logs WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM stock_movements WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM user_permissions WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
    });
    tx();
  } catch (err) {
    return res.status(500).json({ message: 'Failed to remove user', error: err.message });
  }

  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'USER_REMOVED',
    `Removed user account: ${user.username}.`
  );

  res.json({ message: 'User removed' });
};
