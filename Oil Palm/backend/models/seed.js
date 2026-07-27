const db = require('../config/db');
const { initDB } = require('./schema');
const bcrypt = require('bcryptjs');

async function seed() {
  console.log('--- Initializing Database ---');
  initDB();

  console.log('--- Seeding Default Modules ---');
  const modules = ['Inventory Management', 'Stock Movements', 'Seedling Tracking', 'Field Management', 'Analytics Dashboard', 'System Logs', 'Image Uploads'];
  const insertModule = db.prepare('INSERT OR IGNORE INTO modules (name, enabled) VALUES (?, 1)');
  modules.forEach(m => insertModule.run(m));

  console.log('--- Seeding Field Hierarchy ---');
  db.prepare('INSERT OR IGNORE INTO estates (name, notes) VALUES (?, ?)').run('Estate A', 'Default estate for seed data');
  const estateId = db.prepare('SELECT id FROM estates WHERE name = ?').get('Estate A')?.id;
  if (estateId) {
    db.prepare('INSERT OR IGNORE INTO blocks (estate_id, name, notes) VALUES (?, ?, ?)').run(estateId, 'Block 1', 'Sample block');
    const blockId = db.prepare('SELECT id FROM blocks WHERE estate_id = ? AND name = ?').get(estateId, 'Block 1')?.id;
    if (blockId) {
      db.prepare('INSERT OR IGNORE INTO plots (block_id, name, notes) VALUES (?, ?, ?)').run(blockId, 'Plot 1', 'Sample plot');
    }
  }

  console.log('--- Seeding Seedling Batch ---');
  db.prepare(`
    INSERT OR IGNORE INTO seedling_batches (
      batch_number, variety, delivery_date, total_quantity, remaining_quantity, notes, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run('SB-001', 'Tenera', new Date().toISOString().slice(0, 10), 500, 500, 'Starter seedling batch', 'AVAILABLE');

  console.log('--- Seeding Admin User ---');
  const adminUsername = 'admin';
  const adminPassword = 'adminpassword123';
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(adminPassword, salt);

  try {
    const insertAdmin = db.prepare('INSERT INTO users (username, password_hash, role, approved) VALUES (?, ?, ?, ?)');
    insertAdmin.run(adminUsername, passwordHash, 'admin', 1);
    console.log(`Admin user created: ${adminUsername} / ${adminPassword}`);
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || err.code === '23505') {
      console.log('Admin user already exists.');
    } else {
      console.error('Error seeding admin:', err);
    }
  }

  console.log('--- Seed Completed ---');
  process.exit(0);
}

seed();
