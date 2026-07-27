const db = require('../config/db');
const { initDB } = require('../models/schema');
const bcrypt = require('bcryptjs');

// Ensure tables exist
initDB();

const username = 'user';
const password = 'password1234';
const hashedPassword = bcrypt.hashSync(password, 10);
const role = 'staff';

try {
  // Check if user exists
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    db.prepare('UPDATE users SET password_hash = ?, role = ? WHERE id = ?').run(hashedPassword, role, existing.id);
    console.log(`User "${username}" successfully updated with password "${password}"`);
  } else {
    db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run(username, hashedPassword, role);
    console.log(`User "${username}" created with password "${password}"`);
  }
} catch(e) {
  console.error('Error:', e.message);
} finally {
  db.close();
}
