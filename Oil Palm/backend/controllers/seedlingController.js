const db = require('../config/db');

const DEFAULT_VARIETY = 'DEFAULT';

function getSeedlingTransactionColumns() {
  return db.prepare('PRAGMA table_info(seedling_transactions)').all().map((c) => c.name);
}

function usesLegacySeedlingTransactionSchema() {
  const cols = getSeedlingTransactionColumns();
  return cols.includes('batch_id') && cols.includes('quantity_change');
}

function plantingRecordsHasVarietyColumn() {
  const cols = db.prepare('PRAGMA table_info(planting_records)').all().map((c) => c.name);
  return cols.includes('variety');
}

function ensureDefaultBatch(receivedDate) {
  const existing = db.prepare('SELECT id, total_quantity, remaining_quantity FROM seedling_batches WHERE batch_number = ?').get('DEFAULT-BATCH');
  if (existing) return existing;

  const deliveryDate = receivedDate || new Date().toISOString().slice(0, 10);
  const info = db.prepare(`
    INSERT INTO seedling_batches (batch_number, variety, delivery_date, total_quantity, remaining_quantity, notes, status)
    VALUES (?, ?, ?, 0, 0, ?, 'AVAILABLE')
  `).run('DEFAULT-BATCH', DEFAULT_VARIETY, deliveryDate, 'System default batch for Seedlings In/Out');

  return db.prepare('SELECT id, total_quantity, remaining_quantity FROM seedling_batches WHERE id = ?').get(info.lastInsertRowid);
}

function formatTxNotes(supplier, notes) {
  return [
    supplier ? `Supplier: ${supplier}` : null,
    notes || null
  ].filter(Boolean).join(' | ') || null;
}

function formatAnomalyLabel(overValue, shortageValue) {
  return [
    overValue > 0 ? `OVER:${overValue}` : null,
    shortageValue > 0 ? `SHORTAGE:${shortageValue}` : null
  ].filter(Boolean).join(' | ') || null;
}

function parseWholeNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num)) return null;
  return num;
}

// Get statistics
exports.getStats = (req, res) => {
  const stockStats = db.prepare(`
    SELECT
      COUNT(*) AS variety_count,
      COALESCE(SUM(quantity_in_stock), 0) AS total_in_stock
    FROM seedling_stock
  `).get();

  const orderStats = db.prepare(`
    SELECT
      COUNT(*) AS total_orders,
      SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending_orders,
      SUM(CASE WHEN over_supply = 1 THEN 1 ELSE 0 END) AS over_supplied_orders,
      SUM(CASE WHEN under_supply = 1 THEN 1 ELSE 0 END) AS under_supplied_orders
    FROM seedling_orders
  `).get();

  const plantingStats = db.prepare(`
    SELECT COUNT(*) AS planting_count
    FROM planting_records
  `).get();

  res.json({
    ...stockStats,
    ...orderStats,
    planting_count: plantingStats.planting_count || 0
  });
};

exports.getOverview = (req, res) => {
  const stockStats = db.prepare(`
    SELECT
      COUNT(*) AS variety_count,
      COALESCE(SUM(quantity_in_stock), 0) AS total_in_stock
    FROM seedling_stock
  `).get();

  const orderStats = db.prepare(`
    SELECT
      COUNT(*) AS total_orders,
      SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) AS pending_orders,
      SUM(CASE WHEN over_supply = 1 THEN 1 ELSE 0 END) AS over_supplied_orders,
      SUM(CASE WHEN under_supply = 1 THEN 1 ELSE 0 END) AS under_supplied_orders
    FROM seedling_orders
  `).get();

  const plantingStats = db.prepare('SELECT COUNT(*) AS planting_count FROM planting_records').get();
  const stock = db.prepare('SELECT * FROM seedling_stock ORDER BY variety ASC').all();
  const plots = db.prepare(`
    SELECT p.*, b.name AS block_name, e.name AS estate_name, b.estate_id
    FROM plots p
    JOIN blocks b ON b.id = p.block_id
    JOIN estates e ON e.id = b.estate_id
    ORDER BY e.name ASC, b.name ASC, p.name ASC
  `).all();
  const seedlingSuppliers = db.prepare(`
    SELECT * FROM master_registry
    WHERE type = ?
    ORDER BY value ASC
  `).all('seedling_supplier');

  const txColumns = getSeedlingTransactionColumns();
  const hasPlotIdColumn = txColumns.includes('plot_id');
  const transactions = db.prepare(hasPlotIdColumn ? `
    SELECT
      st.*,
      u.username,
      p.id AS actual_plot_id,
      p.name AS plot_name,
      b.name AS block_name,
      e.name AS estate_name
    FROM seedling_transactions st
    LEFT JOIN users u ON st.user_id = u.id
    LEFT JOIN planting_records pr ON st.plot_id = pr.id
    LEFT JOIN plots p ON pr.plot_id = p.id
    LEFT JOIN blocks b ON p.block_id = b.id
    LEFT JOIN estates e ON b.estate_id = e.id
    ORDER BY st.created_at DESC
  ` : `
    SELECT
      st.*,
      u.username
    FROM seedling_transactions st
    LEFT JOIN users u ON st.user_id = u.id
    ORDER BY st.created_at DESC
  `).all();

  const anomalies = db.prepare(`
    SELECT
      id,
      ordered_quantity,
      received_quantity,
      over_supply,
      under_supply,
      status,
      created_at
    FROM seedling_orders
    WHERE over_supply = 1 OR under_supply = 1
    ORDER BY created_at DESC
  `).all();

  res.json({
    stats: {
      ...stockStats,
      ...orderStats,
      planting_count: plantingStats.planting_count || 0
    },
    stock,
    plots,
    seedlingSuppliers,
    transactions,
    anomalies: {
      total_anomalies: anomalies.length,
      over_supplied: anomalies.filter((a) => a.over_supply).length,
      under_supplied: anomalies.filter((a) => a.under_supply).length,
      anomalies
    }
  });
};

// Get all orders
exports.getOrders = (req, res) => {
  const { status } = req.query;
  let query = `
    SELECT *
    FROM seedling_orders
  `;
  const params = [];

  if (status) {
    query += ' WHERE status = ?';
    params.push(status);
  }

  query += ' ORDER BY created_at DESC';
  const orders = db.prepare(query).all(...params);
  res.json(orders);
};

// Get current stock levels
exports.getStock = (req, res) => {
  const stock = db.prepare(`
    SELECT * FROM seedling_stock ORDER BY variety ASC
  `).all();
  res.json(stock);
};

// Record seedling delivery (IN)
exports.recordIn = (req, res) => {
  const { received_quantity, received_date, supplier, over, shortage, notes } = req.body;

  if (!received_quantity) {
    return res.status(400).json({ message: 'Received quantity is required' });
  }

  if (!received_date || !/^\d{4}-\d{2}-\d{2}$/.test(received_date)) {
    return res.status(400).json({ message: 'Received date is required (YYYY-MM-DD)' });
  }

  const orderedQuantityValue = parseWholeNumber(received_quantity);
  if (orderedQuantityValue === null || orderedQuantityValue <= 0) {
    return res.status(400).json({ message: 'Quantity must be a whole number greater than 0' });
  }

  const overValue = over === '' || over === undefined || over === null ? 0 : parseWholeNumber(over);
  const shortageValue = shortage === '' || shortage === undefined || shortage === null ? 0 : parseWholeNumber(shortage);
  if (overValue === null || overValue < 0 || shortageValue === null || shortageValue < 0) {
    return res.status(400).json({ message: 'Over and shortage must be 0 or positive whole numbers' });
  }

  const quantityValue = orderedQuantityValue + overValue - shortageValue;
  if (!Number.isFinite(quantityValue) || quantityValue <= 0) {
    return res.status(400).json({ message: 'Final total quantity (received + over - shortage) must be greater than 0' });
  }

  const transactionTimestamp = `${received_date} 00:00:00`;

  const tx = db.transaction(() => {
    const movementVariety = DEFAULT_VARIETY;

    // Update or create stock record
    const existing = db.prepare('SELECT * FROM seedling_stock WHERE variety = ?').get(movementVariety);
    if (existing) {
      db.prepare(`
        UPDATE seedling_stock
        SET quantity_in_stock = quantity_in_stock + ?, last_updated = ?
        WHERE variety = ?
      `).run(quantityValue, transactionTimestamp, movementVariety);
    } else {
      db.prepare(`
        INSERT INTO seedling_stock (variety, quantity_in_stock, last_updated)
        VALUES (?, ?, ?)
      `).run(movementVariety, quantityValue, transactionTimestamp);
    }

    if (usesLegacySeedlingTransactionSchema()) {
      const batch = ensureDefaultBatch(received_date);
      const prevTotal = Number(batch.total_quantity) || 0;
      const prevRemaining = Number(batch.remaining_quantity) || 0;
      const newTotal = prevTotal + quantityValue;
      const newRemaining = prevRemaining + quantityValue;
      const anomalyLabel = formatAnomalyLabel(overValue, shortageValue);
      const txNotes = formatTxNotes(supplier, notes);

      db.prepare(`
        UPDATE seedling_batches
        SET delivery_date = ?, total_quantity = ?, remaining_quantity = ?, updated_at = ?
        WHERE id = ?
      `).run(received_date, newTotal, newRemaining, transactionTimestamp, batch.id);

      db.prepare(`
        INSERT INTO seedling_transactions (batch_id, transaction_type, quantity_change, previous_total, new_total, previous_remaining, new_remaining, user_id, notes, anomaly_detected, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(batch.id, 'RESTOCK', quantityValue, prevTotal, newTotal, prevRemaining, newRemaining, req.user.id, txNotes, anomalyLabel, transactionTimestamp);
    } else {
      // Record transaction for newer schema
      db.prepare(`
        INSERT INTO seedling_transactions (transaction_type, variety, quantity, order_id, ordered_quantity, received_quantity, over_supply, under_supply, user_id, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run('IN', movementVariety, quantityValue, null, orderedQuantityValue, quantityValue, overValue > 0 ? 1 : 0, shortageValue > 0 ? 1 : 0, req.user.id, formatTxNotes(supplier, notes), transactionTimestamp);
    }

    return { movementVariety };
  });

  try {
    const result = tx();
    db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
      req.user.id,
      'SEEDLING_IN_RECORDED',
      `Recorded seedling buy-in for ${quantityValue} seedlings (DO ${orderedQuantityValue}, over ${overValue}, shortage ${shortageValue}) on ${received_date}${supplier ? ` from ${supplier}` : ''}`
    );
    res.status(201).json({ 
      message: 'Delivery recorded', 
      data: {
        ordered_quantity: orderedQuantityValue,
        total_quantity: quantityValue,
        received_date,
        supplier: supplier || null,
        over: overValue,
        shortage: shortageValue
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to record delivery', error: err.message });
  }
};

// Record seedling planting (OUT)
exports.recordOut = (req, res) => {
  const { plot_id, quantity, date } = req.body;

  if (!plot_id || !quantity) {
    return res.status(400).json({ message: 'Plot and quantity are required' });
  }

  const plotIdValue = parseWholeNumber(plot_id);
  if (plotIdValue === null || plotIdValue <= 0) {
    return res.status(400).json({ message: 'Plot is required' });
  }

  const quantityValue = parseWholeNumber(quantity);
  if (quantityValue === null || quantityValue <= 0) {
    return res.status(400).json({ message: 'Quantity must be a whole number greater than 0' });
  }

  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ message: 'Date must be in YYYY-MM-DD format' });
  }

  const plantingDate = date || new Date().toISOString().split('T')[0];
  const txTimestamp = `${plantingDate} 00:00:00`;

  // Check stock availability
  const stock = db.prepare('SELECT quantity_in_stock FROM seedling_stock WHERE variety = ?').get(DEFAULT_VARIETY);
  const available = stock?.quantity_in_stock || 0;

  if (available < quantityValue) {
    return res.status(400).json({ message: `Insufficient seedlings. Available: ${available}, Requested: ${quantityValue}` });
  }

  const tx = db.transaction(() => {
    // Decrease stock atomically so planting cannot proceed on insufficient balance.
    const stockUpdate = db.prepare(`
      UPDATE seedling_stock
      SET quantity_in_stock = quantity_in_stock - ?, last_updated = ?
      WHERE variety = ? AND quantity_in_stock >= ?
    `).run(quantityValue, txTimestamp, DEFAULT_VARIETY, quantityValue);

    if (stockUpdate.changes === 0) {
      const latest = db.prepare('SELECT quantity_in_stock FROM seedling_stock WHERE variety = ?').get(DEFAULT_VARIETY);
      const remaining = latest?.quantity_in_stock || 0;
      throw new Error(`Insufficient seedlings. Available: ${remaining}, Requested: ${quantityValue}`);
    }

    // Create planting record (support both old schema without `variety` and new schema with it)
    const plantingInfo = plantingRecordsHasVarietyColumn()
      ? db.prepare(`
        INSERT INTO planting_records (plot_id, variety, date, quantity, user_id)
        VALUES (?, ?, ?, ?, ?)
      `).run(plotIdValue, DEFAULT_VARIETY, plantingDate, quantityValue, req.user.id)
      : db.prepare(`
        INSERT INTO planting_records (plot_id, date, quantity, user_id)
        VALUES (?, ?, ?, ?)
      `).run(plotIdValue, plantingDate, quantityValue, req.user.id);

    const plantingRecordId = plantingInfo.lastInsertRowid;

    if (usesLegacySeedlingTransactionSchema()) {
      const batch = ensureDefaultBatch();
      const prevTotal = Number(batch.total_quantity) || 0;
      const prevRemaining = Number(batch.remaining_quantity) || 0;
      const newRemaining = Math.max(prevRemaining - quantityValue, 0);

      db.prepare(`
        UPDATE seedling_batches
        SET remaining_quantity = ?, updated_at = ?
        WHERE id = ?
      `).run(newRemaining, txTimestamp, batch.id);

      db.prepare(`
        INSERT INTO seedling_transactions (batch_id, transaction_type, quantity_change, previous_total, new_total, previous_remaining, new_remaining, user_id, notes, anomaly_detected, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(batch.id, 'PLANT', -quantityValue, prevTotal, prevTotal, prevRemaining, newRemaining, req.user.id, `Planting record ${plantingRecordId}`, null, txTimestamp);
    } else {
      // Record transaction for newer schema
      db.prepare(`
        INSERT INTO seedling_transactions (transaction_type, variety, quantity, plot_id, user_id, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run('OUT', DEFAULT_VARIETY, quantityValue, plantingRecordId, req.user.id, null, txTimestamp);
    }
  });

  try {
    tx();
    db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
      req.user.id,
      'SEEDLING_OUT_RECORDED',
      `Planted ${quantityValue} seedlings`
    );
    res.status(201).json({ message: 'Planting recorded' });
  } catch (err) {
    const statusCode = String(err.message || '').includes('Insufficient seedlings') ? 400 : 500;
    res.status(statusCode).json({ message: statusCode === 400 ? err.message : 'Failed to record planting', error: err.message });
  }
};

// Get all planting records
exports.getPlantings = (req, res) => {
  const plantings = db.prepare(`
    SELECT
      pr.*,
      p.name AS plot_name,
      b.name AS block_name,
      e.name AS estate_name,
      u.username AS staff_name
    FROM planting_records pr
    JOIN plots p ON pr.plot_id = p.id
    JOIN blocks b ON p.block_id = b.id
    JOIN estates e ON b.estate_id = e.id
    LEFT JOIN users u ON pr.user_id = u.id
    ORDER BY pr.date DESC, pr.created_at DESC
  `).all();

  res.json(plantings);
};

// Get transaction history
exports.getTransactionHistory = (req, res) => {
  const { type } = req.query;
  const params = [];
  const txColumns = getSeedlingTransactionColumns();
  const hasPlotIdColumn = txColumns.includes('plot_id');

  let query;
  if (hasPlotIdColumn) {
    query = `
      SELECT
        st.*,
        u.username,
        p.id AS actual_plot_id,
        p.name AS plot_name,
        b.name AS block_name,
        e.name AS estate_name
      FROM seedling_transactions st
      LEFT JOIN users u ON st.user_id = u.id
      LEFT JOIN planting_records pr ON st.plot_id = pr.id
      LEFT JOIN plots p ON pr.plot_id = p.id
      LEFT JOIN blocks b ON p.block_id = b.id
      LEFT JOIN estates e ON b.estate_id = e.id
      WHERE 1=1
    `;
  } else {
    query = `
      SELECT
        st.*,
        u.username
      FROM seedling_transactions st
      LEFT JOIN users u ON st.user_id = u.id
      WHERE 1=1
    `;
  }

  if (type) {
    query += ' AND st.transaction_type = ?';
    params.push(type);
  }

  query += ' ORDER BY st.created_at DESC';
  let transactions = db.prepare(query).all(...params);

  // Legacy schema fallback: derive planting record link from notes text.
  if (!hasPlotIdColumn) {
    const plantingRecordIds = Array.from(new Set(
      transactions
        .map((tx) => Number(String(tx.notes || '').match(/Planting\s+record\s+(\d+)/i)?.[1] || 0))
        .filter((id) => id > 0)
    ));

    const plotMap = new Map();
    if (plantingRecordIds.length) {
      const placeholders = plantingRecordIds.map(() => '?').join(', ');
      const plantingRows = db.prepare(`
        SELECT
          pr.id AS planting_record_id,
          p.id AS actual_plot_id,
          p.name AS plot_name,
          b.name AS block_name,
          e.name AS estate_name
        FROM planting_records pr
        JOIN plots p ON pr.plot_id = p.id
        JOIN blocks b ON p.block_id = b.id
        JOIN estates e ON b.estate_id = e.id
        WHERE pr.id IN (${placeholders})
      `).all(...plantingRecordIds);

      plantingRows.forEach((row) => {
        plotMap.set(Number(row.planting_record_id), row);
      });
    }

    transactions = transactions.map((tx) => {
      const plantingRecordId = Number(String(tx.notes || '').match(/Planting\s+record\s+(\d+)/i)?.[1] || 0);
      const linked = plantingRecordId > 0 ? plotMap.get(plantingRecordId) : null;
      return {
        ...tx,
        plot_id: plantingRecordId || null,
        actual_plot_id: linked?.actual_plot_id || null,
        plot_name: linked?.plot_name || null,
        block_name: linked?.block_name || null,
        estate_name: linked?.estate_name || null
      };
    });
  }

  res.json(transactions);
};

// Update buy-in transaction metadata (supplier, over/shortage, notes, date)
exports.updateTransactionHistory = (req, res) => {
  const { id } = req.params;
  const { supplier, received_quantity, over, shortage, notes, received_date, quantity, date, plot_id } = req.body;

  const txRow = db.prepare('SELECT * FROM seedling_transactions WHERE id = ?').get(id);
  if (!txRow) return res.status(404).json({ message: 'Transaction not found' });

  const txType = String(txRow.transaction_type || '').toUpperCase();

  if (['OUT', 'PLANT'].includes(txType)) {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ message: 'Date is required and must be in YYYY-MM-DD format' });
    }

    const nextQuantityValue = parseWholeNumber(quantity);
    if (nextQuantityValue === null || nextQuantityValue <= 0) {
      return res.status(400).json({ message: 'Quantity must be a whole number greater than 0' });
    }

    const nextPlotId = parseWholeNumber(plot_id);
    if (nextPlotId === null || nextPlotId <= 0) {
      return res.status(400).json({ message: 'Plot is required to edit planting history' });
    }

    const outTimestamp = `${date} 00:00:00`;
    const existingOutQuantity = Math.abs(Number(txRow.quantity_change ?? txRow.quantity ?? txRow.received_quantity ?? 0));
    const deltaQuantity = nextQuantityValue - existingOutQuantity;

    try {
      const tx = db.transaction(() => {
        if (deltaQuantity !== 0) {
          const stock = db.prepare('SELECT quantity_in_stock FROM seedling_stock WHERE variety = ?').get(DEFAULT_VARIETY);
          const available = Number(stock?.quantity_in_stock || 0);
          if (available - deltaQuantity < 0) {
            throw new Error(`Insufficient seedlings to apply edit. Available: ${available}, Additional required: ${Math.max(deltaQuantity, 0)}`);
          }

          db.prepare(`
            UPDATE seedling_stock
            SET quantity_in_stock = quantity_in_stock - ?, last_updated = ?
            WHERE variety = ?
          `).run(deltaQuantity, outTimestamp, DEFAULT_VARIETY);
        }

        let plantingRecordId = Number(txRow.plot_id || 0);
        if (!plantingRecordId) {
          const notesMatch = String(txRow.notes || '').match(/Planting\s+record\s+(\d+)/i);
          plantingRecordId = Number(notesMatch?.[1] || 0);
        }

        if (plantingRecordId > 0) {
          db.prepare(`
            UPDATE planting_records
            SET plot_id = ?, date = ?, quantity = ?
            WHERE id = ?
          `).run(nextPlotId, date, nextQuantityValue, plantingRecordId);
        }

        if (usesLegacySeedlingTransactionSchema()) {
          db.prepare(`
            UPDATE seedling_transactions
            SET quantity_change = ?, created_at = ?
            WHERE id = ?
          `).run(-nextQuantityValue, outTimestamp, id);

          const batchId = txRow.batch_id;
          if (batchId) {
            const batch = db.prepare('SELECT remaining_quantity FROM seedling_batches WHERE id = ?').get(batchId);
            if (batch) {
              const nextRemaining = Number(batch.remaining_quantity || 0) - deltaQuantity;
              if (nextRemaining < 0) {
                throw new Error('Edit would make batch remaining quantity negative');
              }

              db.prepare(`
                UPDATE seedling_batches
                SET remaining_quantity = ?, updated_at = ?
                WHERE id = ?
              `).run(nextRemaining, outTimestamp, batchId);
            }
          }
        } else {
          db.prepare(`
            UPDATE seedling_transactions
            SET quantity = ?, created_at = ?
            WHERE id = ?
          `).run(nextQuantityValue, outTimestamp, id);
        }
      });

      tx();

      db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
        req.user.id,
        'SEEDLING_HISTORY_UPDATED',
        `Updated seedling OUT history ID ${id} to quantity ${nextQuantityValue} on ${date}`
      );

      return res.json({ message: 'Seedling history updated' });
    } catch (err) {
      const statusCode = String(err.message || '').includes('Insufficient seedlings') || String(err.message || '').includes('negative') || String(err.message || '').includes('required') ? 400 : 500;
      return res.status(statusCode).json({ message: statusCode === 400 ? err.message : 'Failed to update seedling history', error: err.message });
    }
  }

  if (received_date && !/^\d{4}-\d{2}-\d{2}$/.test(received_date)) {
    return res.status(400).json({ message: 'Received date must be in YYYY-MM-DD format' });
  }

  const overValue = over === '' || over === undefined || over === null ? 0 : parseWholeNumber(over);
  const shortageValue = shortage === '' || shortage === undefined || shortage === null ? 0 : parseWholeNumber(shortage);
  if (overValue === null || overValue < 0 || shortageValue === null || shortageValue < 0) {
    return res.status(400).json({ message: 'Over and shortage must be 0 or positive whole numbers' });
  }

  const orderedQuantityValue = parseWholeNumber(received_quantity);
  if (orderedQuantityValue === null || orderedQuantityValue <= 0) {
    return res.status(400).json({ message: 'Received quantity must be a whole number greater than 0' });
  }

  const totalQuantityValue = orderedQuantityValue + overValue - shortageValue;
  if (!Number.isFinite(totalQuantityValue) || totalQuantityValue <= 0) {
    return res.status(400).json({ message: 'Final total quantity (received + over - shortage) must be greater than 0' });
  }

  const txTypeForIn = String(txRow.transaction_type || '');
  if (!['IN', 'RESTOCK'].includes(txTypeForIn)) {
    return res.status(400).json({ message: 'Only buy-in history entries can be edited' });
  }

  const nextTimestamp = received_date ? `${received_date} 00:00:00` : txRow.created_at;
  const nextNotes = formatTxNotes(supplier, notes);
  const existingTotalQuantity = Number(txRow.quantity_change ?? txRow.quantity ?? txRow.received_quantity ?? 0);
  const deltaQuantity = totalQuantityValue - existingTotalQuantity;

  try {
    const tx = db.transaction(() => {
      if (deltaQuantity !== 0) {
        const stock = db.prepare('SELECT quantity_in_stock FROM seedling_stock WHERE variety = ?').get(DEFAULT_VARIETY);
        const available = Number(stock?.quantity_in_stock || 0);
        if (available + deltaQuantity < 0) {
          throw new Error(`Insufficient seedlings to apply edit. Available: ${available}, Required reduction: ${Math.abs(deltaQuantity)}`);
        }

        db.prepare(`
          UPDATE seedling_stock
          SET quantity_in_stock = quantity_in_stock + ?, last_updated = ?
          WHERE variety = ?
        `).run(deltaQuantity, nextTimestamp, DEFAULT_VARIETY);
      }

      if (usesLegacySeedlingTransactionSchema()) {
        db.prepare(`
          UPDATE seedling_transactions
          SET quantity_change = ?, notes = ?, anomaly_detected = ?, created_at = ?
          WHERE id = ?
        `).run(totalQuantityValue, nextNotes, formatAnomalyLabel(overValue, shortageValue), nextTimestamp, id);

        const batchId = txRow.batch_id || ensureDefaultBatch(received_date).id;
        const batch = db.prepare('SELECT total_quantity, remaining_quantity FROM seedling_batches WHERE id = ?').get(batchId);
        if (batch) {
          const nextTotal = Number(batch.total_quantity || 0) + deltaQuantity;
          const nextRemaining = Number(batch.remaining_quantity || 0) + deltaQuantity;
          if (nextTotal < 0 || nextRemaining < 0) {
            throw new Error('Edit would make batch quantities negative');
          }

          db.prepare(`
            UPDATE seedling_batches
            SET delivery_date = COALESCE(?, delivery_date), total_quantity = ?, remaining_quantity = ?, updated_at = ?
            WHERE id = ?
          `).run(received_date || null, nextTotal, nextRemaining, nextTimestamp, batchId);
        }
      } else {
        db.prepare(`
          UPDATE seedling_transactions
          SET quantity = ?, ordered_quantity = ?, received_quantity = ?, notes = ?, over_supply = ?, under_supply = ?, created_at = ?
          WHERE id = ?
        `).run(totalQuantityValue, orderedQuantityValue, totalQuantityValue, nextNotes, overValue > 0 ? 1 : 0, shortageValue > 0 ? 1 : 0, nextTimestamp, id);
      }
    });

    tx();

    db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
      req.user.id,
      'SEEDLING_HISTORY_UPDATED',
      `Updated seedling buy-in history ID ${id}${supplier ? ` (supplier: ${supplier})` : ''} to total ${totalQuantityValue} (DO ${orderedQuantityValue}, over ${overValue}, shortage ${shortageValue})`
    );

    res.json({ message: 'Seedling history updated' });
  } catch (err) {
    const statusCode = String(err.message || '').includes('Insufficient seedlings') || String(err.message || '').includes('negative') ? 400 : 500;
    res.status(statusCode).json({ message: statusCode === 400 ? err.message : 'Failed to update seedling history', error: err.message });
  }
};

// Delete transaction history
exports.deleteTransactionHistory = (req, res) => {
  const { id } = req.params;

  const txRow = db.prepare('SELECT * FROM seedling_transactions WHERE id = ?').get(id);
  if (!txRow) return res.status(404).json({ message: 'Transaction not found' });

  const txType = String(txRow.transaction_type || '');
  if (!['IN', 'RESTOCK', 'PLANT', 'OUT'].includes(txType)) {
    return res.status(400).json({ message: 'This transaction cannot be deleted' });
  }

  try {
    const tx = db.transaction(() => {
      const quantityValue = Number(txRow.quantity_change ?? txRow.quantity ?? txRow.received_quantity ?? 0);
      
      // Reverse the stock impact
      if (quantityValue !== 0) {
        const stock = db.prepare('SELECT quantity_in_stock FROM seedling_stock WHERE variety = ?').get(DEFAULT_VARIETY);
        const available = Number(stock?.quantity_in_stock || 0);
        const wouldBeNegative = available - quantityValue < 0;
        
        if (wouldBeNegative) {
          throw new Error(`Cannot delete: would make stock negative. Current: ${available}, Transaction amount: ${quantityValue}`);
        }

        db.prepare(`
          UPDATE seedling_stock
          SET quantity_in_stock = quantity_in_stock - ?, last_updated = ?
          WHERE variety = ?
        `).run(quantityValue, new Date().toISOString(), DEFAULT_VARIETY);
      }

      // If associated with batch, update batch totals
      const batchId = txRow.batch_id;
      if (batchId) {
        const batch = db.prepare('SELECT total_quantity, remaining_quantity FROM seedling_batches WHERE id = ?').get(batchId);
        if (batch) {
          const quantityValue = Number(txRow.quantity_change ?? txRow.quantity ?? txRow.received_quantity ?? 0);
          const nextTotal = Number(batch.total_quantity || 0) - quantityValue;
          const nextRemaining = Number(batch.remaining_quantity || 0) - quantityValue;
          
          if (nextTotal < 0 || nextRemaining < 0) {
            throw new Error('Cannot delete: would make batch quantities negative');
          }

          db.prepare(`
            UPDATE seedling_batches
            SET total_quantity = ?, remaining_quantity = ?, updated_at = ?
            WHERE id = ?
          `).run(nextTotal, nextRemaining, new Date().toISOString(), batchId);
        }
      }

      // Delete the transaction
      db.prepare('DELETE FROM seedling_transactions WHERE id = ?').run(id);
    });

    tx();

    db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
      req.user.id,
      'SEEDLING_HISTORY_DELETED',
      `Deleted seedling ${txType} transaction ID ${id}`
    );

    res.json({ message: 'Seedling transaction deleted' });
  } catch (err) {
    const statusCode = String(err.message || '').includes('negative') ? 400 : 500;
    res.status(statusCode).json({ message: statusCode === 400 ? err.message : 'Failed to delete seedling transaction', error: err.message });
  }
};

// Get supply anomalies
exports.getSupplyAnomalies = (req, res) => {
  const anomalies = db.prepare(`
    SELECT
      id,
      ordered_quantity,
      received_quantity,
      over_supply,
      under_supply,
      status,
      created_at
    FROM seedling_orders
    WHERE over_supply = 1 OR under_supply = 1
    ORDER BY created_at DESC
  `).all();

  res.json({
    total_anomalies: anomalies.length,
    over_supplied: anomalies.filter(a => a.over_supply).length,
    under_supplied: anomalies.filter(a => a.under_supply).length,
    anomalies
  });
};
