const db = require('../config/db');

exports.getLogs = (req, res) => {
  const logs = db.prepare(`
    SELECT l.*, u.username as user_name 
    FROM logs l 
    LEFT JOIN users u ON l.user_id = u.id 
    ORDER BY l.created_at DESC 
    LIMIT 500
  `).all();
  res.json(logs);
};

exports.clearLogs = (req, res) => {
  db.prepare('DELETE FROM logs').run();
  res.json({ message: 'Logs cleared' });
};
