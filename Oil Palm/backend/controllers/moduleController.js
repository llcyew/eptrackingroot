const db = require('../config/db');

exports.getModules = (req, res) => {
  const modules = db.prepare('SELECT * FROM modules').all();
  res.json(modules);
};

exports.updateModule = (req, res) => {
  const { id } = req.params;
  const { enabled } = req.body;
  db.prepare('UPDATE modules SET enabled = ? WHERE id = ?').run(enabled ? 1 : 0, id);
  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'MODULE_STATUS_CHANGED',
    `Module ID ${id} status set to ${enabled ? 'ENABLED' : 'DISABLED'}.`
  );
  res.json({ message: 'Module updated' });
};
