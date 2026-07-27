const db = require('../config/db');
const path = require('path');
const fs = require('fs');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

exports.uploadImage = (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  if (req.file.size > MAX_FILE_SIZE) return res.status(413).json({ message: 'File too large (max 5MB)' });
  if (!ALLOWED_MIME_TYPES.includes(req.file.mimetype)) return res.status(415).json({ message: 'Invalid file type. Only JPEG, PNG, GIF, WebP allowed' });
  
  const { product_id } = req.body;
  const filePath = `/uploads/${req.file.filename}`;

  db.prepare('INSERT INTO uploads (product_id, file_path, file_type) VALUES (?, ?, ?)').run(
    product_id,
    filePath,
    req.file.mimetype
  );

  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'IMAGE_UPLOADED',
    `Image uploaded for product ID ${product_id}.`
  );

  res.json({ message: 'File uploaded successfully', filePath });
};

exports.uploadMovementProof = (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  if (req.file.size > MAX_FILE_SIZE) return res.status(413).json({ message: 'File too large (max 5MB)' });
  if (!ALLOWED_MIME_TYPES.includes(req.file.mimetype)) return res.status(415).json({ message: 'Invalid file type. Only JPEG, PNG, GIF, WebP allowed' });

  const { movement_id } = req.body;
  if (!movement_id) return res.status(400).json({ message: 'Movement ID is required' });

  const movement = db.prepare('SELECT id, proof_image_path FROM stock_movements WHERE id = ?').get(movement_id);
  if (!movement) return res.status(404).json({ message: 'Movement not found' });

  const filePath = `/uploads/${req.file.filename}`;
  db.prepare('UPDATE stock_movements SET proof_image_path = ? WHERE id = ?').run(filePath, movement_id);

  if (movement.proof_image_path) {
    const oldFileName = path.basename(movement.proof_image_path);
    const oldActualPath = path.join(__dirname, '../uploads', oldFileName);
    fs.unlink(oldActualPath, () => {});
  }

  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id,
    'MOVEMENT_PROOF_UPLOADED',
    `Proof image uploaded for movement ID ${movement_id}.`
  );

  res.json({ message: 'Movement proof uploaded successfully', filePath });
};

exports.deleteImage = async (req, res) => {
  const { id } = req.params;
  const upload = db.prepare('SELECT * FROM uploads WHERE id = ?').get(id);
  if (!upload) return res.status(404).json({ message: 'Image not found' });

  const fileName = path.basename(upload.file_path);
  const actualPath = path.join(__dirname, '../uploads', fileName);

  try {
    // Delete from filesystem first
    await fs.promises.unlink(actualPath);
    
    // Only delete DB record if file deletion succeeded
    db.prepare('DELETE FROM uploads WHERE id = ?').run(id);
    
    db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
      req.user.id,
      'IMAGE_DELETED',
      `Image ID ${id} deleted.`
    );
    
    res.json({ message: 'Image deleted' });
  } catch (err) {
    // If file doesn't exist but DB record does, still delete it from DB
    if (err.code === 'ENOENT') {
      db.prepare('DELETE FROM uploads WHERE id = ?').run(id);
      db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
        req.user.id,
        'IMAGE_DELETED',
        `Image ID ${id} deleted (file already missing).`
      );
      return res.json({ message: 'Image record deleted (file not found)' });
    }
    console.error('Error deleting image:', err);
    res.status(500).json({ message: 'Failed to delete image', error: err.message });
  }
};
