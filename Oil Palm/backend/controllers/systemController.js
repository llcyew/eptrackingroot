const { createDesktopBackup, listBackupSnapshots, restoreDesktopBackup } = require('../services/backupService');

exports.createDesktopBackup = (req, res) => {
  try {
    const result = createDesktopBackup();

    res.status(201).json({
      message: 'Backup created successfully',
      ...result
    });
  } catch (err) {
    if (err.code === 'DB_NOT_FOUND') {
      return res.status(404).json({ message: err.message, dbPath: err.dbPath });
    }
    res.status(500).json({ message: 'Failed to create backup', error: err.message });
  }
};

exports.listDesktopBackups = (_req, res) => {
  try {
    const snapshots = listBackupSnapshots();
    res.json({ snapshots });
  } catch (err) {
    res.status(500).json({ message: 'Failed to list backups', error: err.message });
  }
};

exports.restoreDesktopBackup = (req, res) => {
  try {
    const { snapshotPath } = req.body || {};
    const result = restoreDesktopBackup(snapshotPath);
    res.status(200).json({
      message: 'Backup restored and database reloaded.',
      ...result
    });
  } catch (err) {
    if (['INVALID_SNAPSHOT_PATH', 'SNAPSHOT_OUTSIDE_BACKUP_DIR', 'SNAPSHOT_NOT_FOUND', 'SNAPSHOT_INVALID', 'SNAPSHOT_NO_DB_FILES'].includes(err.code)) {
      return res.status(400).json({ message: err.message, code: err.code });
    }
    if (err.code === 'DB_NOT_FOUND') {
      return res.status(404).json({ message: err.message, dbPath: err.dbPath });
    }
    res.status(500).json({ message: 'Failed to restore backup', error: err.message });
  }
};
