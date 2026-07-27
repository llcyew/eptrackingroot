const db = require('../config/db');

const runLog = (userId, action, details) => {
  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(userId, action, details);
};

exports.getHierarchy = (req, res) => {
  const estates = db.prepare('SELECT * FROM estates ORDER BY name ASC').all();
  const blocks = db.prepare(`
    SELECT b.*, e.name AS estate_name
    FROM blocks b
    JOIN estates e ON e.id = b.estate_id
    ORDER BY e.name ASC, b.name ASC
  `).all();
  const plots = db.prepare(`
    SELECT p.*, b.name AS block_name, e.name AS estate_name
    FROM plots p
    JOIN blocks b ON b.id = p.block_id
    JOIN estates e ON e.id = b.estate_id
    ORDER BY e.name ASC, b.name ASC, p.name ASC
  `).all();

  res.json({ estates, blocks, plots });
};

exports.getStats = (req, res) => {
  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM estates) AS estate_count,
      (SELECT COUNT(*) FROM blocks) AS block_count,
      (SELECT COUNT(*) FROM plots) AS plot_count,
      (SELECT COUNT(*) FROM planting_records) AS planting_count
  `).get();

  res.json(stats);
};

exports.getOverview = (req, res) => {
  const estates = db.prepare('SELECT * FROM estates ORDER BY name ASC').all();
  const blocks = db.prepare(`
    SELECT b.*, e.name AS estate_name
    FROM blocks b
    JOIN estates e ON e.id = b.estate_id
    ORDER BY e.name ASC, b.name ASC
  `).all();
  const plots = db.prepare(`
    SELECT p.*, b.name AS block_name, e.name AS estate_name, b.estate_id
    FROM plots p
    JOIN blocks b ON b.id = p.block_id
    JOIN estates e ON e.id = b.estate_id
    ORDER BY e.name ASC, b.name ASC, p.name ASC
  `).all();
  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM estates) AS estate_count,
      (SELECT COUNT(*) FROM blocks) AS block_count,
      (SELECT COUNT(*) FROM plots) AS plot_count,
      (SELECT COUNT(*) FROM planting_records) AS planting_count
  `).get();

  res.json({ hierarchy: { estates, blocks, plots }, stats });
};

exports.getEstates = (req, res) => {
  res.json(db.prepare('SELECT * FROM estates ORDER BY name ASC').all());
};

exports.createEstate = (req, res) => {
  const { name, notes } = req.body;
  if (!name) return res.status(400).json({ message: 'Estate name is required' });

  const existing = db.prepare('SELECT id FROM estates WHERE name = ?').get(name.trim());
  if (existing) return res.status(409).json({ message: 'Estate already exists' });

  const info = db.prepare('INSERT INTO estates (name, notes) VALUES (?, ?)').run(name.trim(), notes || null);
  runLog(req.user.id, 'ESTATE_CREATED', `Created estate ${name.trim()}.`);
  res.status(201).json({ message: 'Estate created', id: info.lastInsertRowid });
};

exports.updateEstate = (req, res) => {
  const { id } = req.params;
  const { name, notes } = req.body;
  const estate = db.prepare('SELECT * FROM estates WHERE id = ?').get(id);
  if (!estate) return res.status(404).json({ message: 'Estate not found' });

  db.prepare('UPDATE estates SET name = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
    name?.trim() || estate.name,
    notes ?? estate.notes,
    id
  );
  runLog(req.user.id, 'ESTATE_UPDATED', `Updated estate ${estate.name}.`);
  res.json({ message: 'Estate updated' });
};

exports.deleteEstate = (req, res) => {
  const { id } = req.params;
  const estate = db.prepare('SELECT * FROM estates WHERE id = ?').get(id);
  if (!estate) return res.status(404).json({ message: 'Estate not found' });

  db.prepare('DELETE FROM estates WHERE id = ?').run(id);
  runLog(req.user.id, 'ESTATE_REMOVED', `Removed estate ${estate.name}.`);
  res.json({ message: 'Estate removed' });
};

exports.getBlocks = (req, res) => {
  const blocks = db.prepare(`
    SELECT b.*, e.name AS estate_name
    FROM blocks b
    JOIN estates e ON e.id = b.estate_id
    ORDER BY e.name ASC, b.name ASC
  `).all();
  res.json(blocks);
};

exports.createBlock = (req, res) => {
  const { estate_id, name, notes } = req.body;
  if (!estate_id || !name) return res.status(400).json({ message: 'Estate and block name are required' });
  const estate = db.prepare('SELECT id FROM estates WHERE id = ?').get(estate_id);
  if (!estate) return res.status(404).json({ message: 'Estate not found' });

  const info = db.prepare('INSERT INTO blocks (estate_id, name, notes) VALUES (?, ?, ?)').run(estate_id, name.trim(), notes || null);
  runLog(req.user.id, 'BLOCK_CREATED', `Created block ${name.trim()} under estate ID ${estate_id}.`);
  res.status(201).json({ message: 'Block created', id: info.lastInsertRowid });
};

exports.updateBlock = (req, res) => {
  const { id } = req.params;
  const { estate_id, name, notes } = req.body;
  const block = db.prepare('SELECT * FROM blocks WHERE id = ?').get(id);
  if (!block) return res.status(404).json({ message: 'Block not found' });

  db.prepare('UPDATE blocks SET estate_id = ?, name = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
    estate_id || block.estate_id,
    name?.trim() || block.name,
    notes ?? block.notes,
    id
  );
  runLog(req.user.id, 'BLOCK_UPDATED', `Updated block ${block.name}.`);
  res.json({ message: 'Block updated' });
};

exports.deleteBlock = (req, res) => {
  const { id } = req.params;
  const block = db.prepare('SELECT * FROM blocks WHERE id = ?').get(id);
  if (!block) return res.status(404).json({ message: 'Block not found' });

  db.prepare('DELETE FROM blocks WHERE id = ?').run(id);
  runLog(req.user.id, 'BLOCK_REMOVED', `Removed block ${block.name}.`);
  res.json({ message: 'Block removed' });
};

exports.getPlots = (req, res) => {
  const plots = db.prepare(`
    SELECT p.*, b.name AS block_name, e.name AS estate_name, b.estate_id
    FROM plots p
    JOIN blocks b ON b.id = p.block_id
    JOIN estates e ON e.id = b.estate_id
    ORDER BY e.name ASC, b.name ASC, p.name ASC
  `).all();
  res.json(plots);
};

exports.createPlot = (req, res) => {
  const { block_id, name, notes } = req.body;
  if (!block_id || !name) return res.status(400).json({ message: 'Block and plot name are required' });
  const block = db.prepare('SELECT id FROM blocks WHERE id = ?').get(block_id);
  if (!block) return res.status(404).json({ message: 'Block not found' });

  const info = db.prepare('INSERT INTO plots (block_id, name, notes) VALUES (?, ?, ?)').run(block_id, name.trim(), notes || null);
  runLog(req.user.id, 'PLOT_CREATED', `Created plot ${name.trim()} under block ID ${block_id}.`);
  res.status(201).json({ message: 'Plot created', id: info.lastInsertRowid });
};

exports.updatePlot = (req, res) => {
  const { id } = req.params;
  const { block_id, name, notes } = req.body;
  const plot = db.prepare('SELECT * FROM plots WHERE id = ?').get(id);
  if (!plot) return res.status(404).json({ message: 'Plot not found' });

  db.prepare('UPDATE plots SET block_id = ?, name = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
    block_id || plot.block_id,
    name?.trim() || plot.name,
    notes ?? plot.notes,
    id
  );
  runLog(req.user.id, 'PLOT_UPDATED', `Updated plot ${plot.name}.`);
  res.json({ message: 'Plot updated' });
};

exports.deletePlot = (req, res) => {
  const { id } = req.params;
  const plot = db.prepare('SELECT * FROM plots WHERE id = ?').get(id);
  if (!plot) return res.status(404).json({ message: 'Plot not found' });

  db.prepare('DELETE FROM plots WHERE id = ?').run(id);
  runLog(req.user.id, 'PLOT_REMOVED', `Removed plot ${plot.name}.`);
  res.json({ message: 'Plot removed' });
};
