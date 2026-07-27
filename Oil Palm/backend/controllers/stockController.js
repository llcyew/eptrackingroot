const db = require('../config/db');

exports.getHistory = (req, res) => {
  const history = db.prepare(`
    SELECT sm.*, sm.purchase_date AS history_timestamp, i.product_name, u.username as staff_name 
    FROM stock_movements sm 
    JOIN inventory i ON sm.product_id = i.id 
    LEFT JOIN users u ON sm.user_id = u.id 
    ORDER BY sm.purchase_date DESC, sm.created_at DESC
  `).all();
  res.json(history);
};

exports.buy = (req, res) => {
  const { product_id, purchase_date, quantity, invoice_number, supplier } = req.body;
  if (!product_id || !purchase_date || !quantity) {
    return res.status(400).json({ message: 'Product, purchase date, and quantity are required' });
  }

  const parsedQty = parseFloat(quantity);
  if (Number.isNaN(parsedQty) || parsedQty <= 0) {
    return res.status(400).json({ message: 'Quantity must be greater than 0' });
  }

  const product = db.prepare('SELECT id, quantity, location, purchase_date FROM inventory WHERE id = ?').get(product_id);
  if (!product) return res.status(404).json({ message: 'Product not found' });

  const newQuantity = product.quantity + parsedQty;

  let movementId = null;
  const tx = db.transaction(() => {
    db.prepare("UPDATE inventory SET quantity = ?, purchase_date = ?, supplier = COALESCE(NULLIF(?, ''), supplier) WHERE id = ?").run(newQuantity, purchase_date, supplier || null, product_id);
    const movementInfo = db.prepare(`
      INSERT INTO stock_movements (product_id, type, quantity, purchase_date, invoice_number, supplier, from_location, to_location, car_plate, driver_name, user_id, updated_at)
      VALUES (?, 'BUY', ?, ?, ?, ?, ?, ?, NULL, NULL, ?, CURRENT_TIMESTAMP)
    `).run(product_id, parsedQty, purchase_date, invoice_number || null, supplier || null, product.location || null, product.location || null, req.user.id);

    movementId = movementInfo.lastInsertRowid;
  });

  try {
    tx();

    db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
      req.user.id,
      'STOCK_BUY',
      `Purchased ${parsedQty} units for product ID ${product_id} on ${purchase_date}${supplier ? ` from ${supplier}` : ''}${invoice_number ? `, invoice ${invoice_number}` : ''}.`
    );

    return res.json({ message: 'Purchase recorded successfully', newQuantity, movementId });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to record purchase', error: err.message });
  }
};

exports.move = (req, res) => {
  const { product_id, type, quantity, from_location, to_location, car_plate, driver_name, purchase_date, invoice_number } = req.body;
  if (!product_id || !type || !quantity) return res.status(400).json({ message: 'Missing required fields' });
  if (!['OUT', 'TRANSFER', 'IN', 'BUY'].includes(type)) return res.status(400).json({ message: 'Unsupported movement type' });
  if (type !== 'BUY' && (!car_plate || !driver_name)) return res.status(400).json({ message: 'Car plate and driver name are required' });

  const parsedQty = parseFloat(quantity);
  if (Number.isNaN(parsedQty) || parsedQty <= 0) return res.status(400).json({ message: 'Quantity must be greater than 0' });

  // Update Inventory Quantity
  const product = db.prepare('SELECT quantity, location FROM inventory WHERE id = ?').get(product_id);
  if (!product) return res.status(404).json({ message: 'Product not found' });

  let newQuantity = product.quantity;
  if (type === 'IN' || type === 'BUY') newQuantity += parsedQty;
  else if (type === 'OUT') newQuantity -= parsedQty;
  else if (type === 'TRANSFER') {
    // Location update handled separately if needed, for simplicity we just log movement
  }

  if (newQuantity < 0) return res.status(400).json({ message: 'Insufficient stock' });

  // Update inventory
  db.prepare('UPDATE inventory SET quantity = ? WHERE id = ?').run(newQuantity, product_id);

  // If TRANSFER, we might want to update the location in the inventory table as well
  if (type === 'TRANSFER' && to_location) {
    db.prepare('UPDATE inventory SET location = ? WHERE id = ?').run(to_location, product_id);
  }

  // Log Movement
  const movementInfo = db.prepare(`
    INSERT INTO stock_movements (product_id, type, quantity, purchase_date, invoice_number, from_location, to_location, car_plate, driver_name, user_id, updated_at) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
  `).run(product_id, type, parsedQty, purchase_date || null, invoice_number || null, from_location || product.location, to_location, type === 'BUY' ? null : car_plate, type === 'BUY' ? null : driver_name, req.user.id);

  const createdMovementId = movementInfo.lastInsertRowid;

  // System Log
  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'STOCK_MOVEMENT',
    `${type} of ${parsedQty} for product ID ${product_id}${type === 'BUY' ? '' : ` by ${driver_name} (${car_plate})`}.`
  );

  res.json({ message: 'Stock update successful', newQuantity, movementId: createdMovementId });
};

exports.updateHistory = (req, res) => {
  const { id } = req.params;
  const { product_id, type, quantity, driver_name, car_plate, from_location, to_location, purchase_date, invoice_number } = req.body;

  const existing = db.prepare('SELECT * FROM stock_movements WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ message: 'Movement record not found' });
  if (!product_id || !type || !quantity) {
    return res.status(400).json({ message: 'Missing required fields' });
  }
  if (type !== 'BUY' && (!driver_name || !car_plate)) {
    return res.status(400).json({ message: 'Driver name and car plate are required' });
  }

  const parsedQty = parseFloat(quantity);
  if (Number.isNaN(parsedQty) || parsedQty <= 0) return res.status(400).json({ message: 'Invalid quantity' });

  const deltaFor = (movementType, qty) => {
    if (movementType === 'IN' || movementType === 'BUY') return qty;
    if (movementType === 'OUT') return -qty;
    return 0;
  };

  const currentProduct = db.prepare('SELECT id, quantity FROM inventory WHERE id = ?').get(existing.product_id);
  const nextProduct = db.prepare('SELECT id, quantity FROM inventory WHERE id = ?').get(product_id);
  if (!nextProduct) return res.status(404).json({ message: 'Target product not found' });
  if (!currentProduct) return res.status(404).json({ message: 'Current product not found' });

  const oldDelta = deltaFor(existing.type, parseFloat(existing.quantity));
  const newDelta = deltaFor(type, parsedQty);

  const tx = db.transaction(() => {
    if (existing.product_id === Number(product_id)) {
      const adjustedQty = currentProduct.quantity - oldDelta + newDelta;
      if (adjustedQty < 0) throw new Error('Insufficient stock after update');
      db.prepare('UPDATE inventory SET quantity = ? WHERE id = ?').run(adjustedQty, product_id);
    } else {
      const oldProductAdjusted = currentProduct.quantity - oldDelta;
      const newProductAdjusted = nextProduct.quantity + newDelta;
      if (oldProductAdjusted < 0 || newProductAdjusted < 0) throw new Error('Insufficient stock after update');
      db.prepare('UPDATE inventory SET quantity = ? WHERE id = ?').run(oldProductAdjusted, existing.product_id);
      db.prepare('UPDATE inventory SET quantity = ? WHERE id = ?').run(newProductAdjusted, product_id);
    }

    db.prepare(`
      UPDATE stock_movements
      SET product_id = ?, type = ?, quantity = ?, purchase_date = ?, invoice_number = ?, driver_name = ?, car_plate = ?, from_location = ?, to_location = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(product_id, type, parsedQty, purchase_date || null, invoice_number || null, driver_name, car_plate, from_location || null, to_location || null, id);
  });

  try {
    tx();
  } catch (err) {
    return res.status(400).json({ message: err.message || 'Failed to update movement history' });
  }

  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'STOCK_MOVEMENT_UPDATED',
    `Updated movement ID ${id}: ${type} ${parsedQty}, ${driver_name} (${car_plate}).`
  );

  res.json({ message: 'Movement history updated' });
};

exports.deleteHistory = (req, res) => {
  const { id } = req.params;
  const movement = db.prepare('SELECT * FROM stock_movements WHERE id = ?').get(id);
  if (!movement) return res.status(404).json({ message: 'Movement record not found' });

  const product = db.prepare('SELECT id, quantity FROM inventory WHERE id = ?').get(movement.product_id);
  if (!product) return res.status(404).json({ message: 'Product not found' });

  const qty = parseFloat(movement.quantity || 0);
  const reverseDelta = movement.type === 'IN' || movement.type === 'BUY' ? -qty : movement.type === 'OUT' ? qty : 0;
  const nextQty = product.quantity + reverseDelta;
  if (nextQty < 0) return res.status(400).json({ message: 'Cannot remove movement due to insufficient stock rollback' });

  const tx = db.transaction(() => {
    db.prepare('UPDATE inventory SET quantity = ? WHERE id = ?').run(nextQty, movement.product_id);
    db.prepare('DELETE FROM stock_movements WHERE id = ?').run(id);
  });

  try {
    tx();
  } catch (err) {
    return res.status(500).json({ message: 'Failed to delete movement history', error: err.message });
  }

  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'STOCK_MOVEMENT_DELETED',
    `Deleted movement ID ${id}.`
  );

  res.json({ message: 'Movement history removed' });
};
