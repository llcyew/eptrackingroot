const db = require('../config/db');

// Input sanitization utility
function sanitizeText(input, maxLength = 255) {
  if (typeof input !== 'string') return '';
  return input.trim().substring(0, maxLength);
}

function validateQuantity(qty) {
  const parsed = parseFloat(qty || 0);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error('Quantity must be a non-negative number');
  }
  return parsed;
}

exports.getAll = (req, res) => {

  const products = db.prepare(`
    SELECT i.*, (
      SELECT u.file_path
      FROM uploads u
      WHERE u.product_id = i.id
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT 1
    ) AS image_path
    FROM inventory i
    ORDER BY i.created_at DESC
  `).all();
  res.json(products);
};

exports.getOne = (req, res) => {
  const product = db.prepare(`
    SELECT i.*, u.file_path, u.file_type 
    FROM inventory i 
    LEFT JOIN uploads u ON i.id = u.product_id 
    WHERE i.id = ?
  `).get(req.params.id);

  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json(product);
};

exports.create = (req, res) => {
  try {
    const { product_name, category, brand, quantity, unit, supplier, purchase_date, location, notes } = req.body;
    
    const sanitizedName = sanitizeText(product_name, 100);
    const sanitizedCategory = sanitizeText(category, 50);
    const sanitizedBrand = sanitizeText(brand, 50);
    const sanitizedUnit = sanitizeText(unit, 20);
    const sanitizedSupplier = sanitizeText(supplier, 100);
    const sanitizedLocation = sanitizeText(location, 100);
    const sanitizedNotes = sanitizeText(notes, 500);
    const parsedQty = validateQuantity(quantity);
    
    if (!sanitizedName || !sanitizedCategory || !sanitizedUnit) {
      return res.status(400).json({ message: 'Missing or invalid required fields (name, category, unit)' });
    }

    const info = db.prepare(`
      INSERT INTO inventory (product_name, category, brand, quantity, unit, supplier, purchase_date, location, notes) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(sanitizedName, sanitizedCategory, sanitizedBrand, parsedQty, sanitizedUnit, sanitizedSupplier, purchase_date, sanitizedLocation, sanitizedNotes);

    db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
      req.user.id,
      'INVENTORY_CREATED',
      `Product ${sanitizedName} created.`
    );

    res.status(201).json({ id: info.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to create product' });
  }
};

exports.update = (req, res) => {
  try {
    const { id } = req.params;
    const { product_name, category, brand, quantity, unit, supplier, purchase_date, location, notes } = req.body;

    const existing = db.prepare('SELECT * FROM inventory WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ message: 'Product not found' });

    const sanitizedName = sanitizeText(product_name, 100);
    const sanitizedCategory = sanitizeText(category, 50);
    const sanitizedBrand = sanitizeText(brand, 50);
    const sanitizedUnit = sanitizeText(unit, 20);
    const sanitizedSupplier = sanitizeText(supplier, 100);
    const sanitizedLocation = sanitizeText(location, 100);
    const sanitizedNotes = sanitizeText(notes, 500);
    const parsedQty = validateQuantity(quantity);

    if (!sanitizedName || !sanitizedCategory || !sanitizedUnit) {
      return res.status(400).json({ message: 'Missing or invalid required fields' });
    }

    db.prepare(`
      UPDATE inventory 
      SET product_name = ?, category = ?, brand = ?, quantity = ?, unit = ?, supplier = ?, purchase_date = ?, location = ?, notes = ? 
      WHERE id = ?
    `).run(sanitizedName, sanitizedCategory, sanitizedBrand, parsedQty, sanitizedUnit, sanitizedSupplier, purchase_date, sanitizedLocation, sanitizedNotes, id);

    db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
      req.user.id,
      'INVENTORY_UPDATED',
      `Product ID ${id} updated.`
    );

    res.json({ message: 'Product updated' });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to update product' });
  }
};

exports.delete = (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM inventory WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ message: 'Product not found' });
  
  db.prepare('DELETE FROM inventory WHERE id = ?').run(id);
  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'INVENTORY_DELETED',
    `Product ID ${id} deleted.`
  );
  res.json({ message: 'Product deleted' });
};
