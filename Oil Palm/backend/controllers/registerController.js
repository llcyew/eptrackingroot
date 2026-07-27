const db = require('../config/db');

const VALID_TYPES = new Set(['car_plate', 'driver', 'fertiliser', 'pesticide', 'location', 'supplier', 'seedling_supplier']);

exports.getAll = (req, res) => {
  const { type } = req.query;
  if (type && !VALID_TYPES.has(type)) {
    return res.status(400).json({ message: 'Invalid register type' });
  }

  if (type) {
    const rows = db.prepare('SELECT * FROM master_registry WHERE type = ? ORDER BY value ASC').all(type);
    return res.json(rows);
  }

  const rows = db.prepare('SELECT * FROM master_registry ORDER BY type ASC, value ASC').all();
  res.json(rows);
};

exports.create = (req, res) => {
  const { type, value } = req.body;
  if (!type || !value) {
    return res.status(400).json({ message: 'Type and value are required' });
  }
  if (!VALID_TYPES.has(type)) {
    return res.status(400).json({ message: 'Invalid register type' });
  }

  const cleanedValue = value.trim();
  if (!cleanedValue) {
    return res.status(400).json({ message: 'Value cannot be empty' });
  }

  try {
    const info = db.prepare('INSERT INTO master_registry (type, value) VALUES (?, ?)').run(type, cleanedValue);
    db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
      req.user.id,
      'REGISTER_CREATED',
      `${type} registered: ${cleanedValue}`
    );
    res.status(201).json({ id: info.lastInsertRowid, type, value: cleanedValue });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || err.code === '23505') {
      return res.status(409).json({ message: 'Record already exists' });
    }
    throw err;
  }
};

exports.remove = (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM master_registry WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ message: 'Record not found' });
  }

  db.prepare('DELETE FROM master_registry WHERE id = ?').run(id);
  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'REGISTER_DELETED',
    `${existing.type} removed: ${existing.value}`
  );

  res.json({ message: 'Record deleted' });
};
