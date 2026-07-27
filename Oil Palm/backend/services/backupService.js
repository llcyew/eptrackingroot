const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const db = require('../config/db');

function getDbPaths() {
  const dbFile = process.env.DB_PATH || 'inventory.db';
  const dbPath = path.resolve(__dirname, '..', dbFile);
  const dbWalPath = `${dbPath}-wal`;
  const dbShmPath = `${dbPath}-shm`;
  return { dbPath, dbWalPath, dbShmPath };
}

function isDatabaseArtifact(fileName) {
  return /\.db(?:-wal|-shm)?$/i.test(fileName);
}

function walkFiles(rootDir, options = {}) {
  const { skipDirs = new Set() } = options;
  const files = [];

  if (!fs.existsSync(rootDir)) return files;

  const walk = (currentDir) => {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const entryPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        if (skipDirs.has(entry.name)) continue;
        walk(entryPath);
      } else {
        files.push(entryPath);
      }
    }
  };

  walk(rootDir);
  return files;
}

function listDatabaseArtifacts(baseDir, primaryDbPath) {
  const skipDirs = new Set(['node_modules']);
  const discovered = walkFiles(baseDir, { skipDirs }).filter((filePath) => isDatabaseArtifact(path.basename(filePath)));

  const ordered = [
    primaryDbPath,
    `${primaryDbPath}-wal`,
    `${primaryDbPath}-shm`,
    ...discovered
  ];

  const unique = [];
  const seen = new Set();

  ordered.forEach((filePath) => {
    const resolved = path.resolve(filePath);
    if (seen.has(resolved)) return;
    seen.add(resolved);
    if (fs.existsSync(resolved)) unique.push(resolved);
  });

  return unique;
}

function copyFilePreserveRelative(filePath, baseDir, targetRoot) {
  const relativePath = path.relative(baseDir, filePath);
  const targetPath = path.join(targetRoot, relativePath);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.copyFileSync(filePath, targetPath);
  return targetPath;
}

function getBackupDir() {
  return path.join(process.env.HOME || process.env.USERPROFILE || '.', 'Desktop', 'OilPalm-Backups');
}

function ensureBackupDir() {
  const backupDir = getBackupDir();
  fs.mkdirSync(backupDir, { recursive: true });
  return backupDir;
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function copyDirectoryRecursive(sourceDir, targetDir) {
  if (!fs.existsSync(sourceDir)) return false;
  fs.mkdirSync(targetDir, { recursive: true });

  const entries = fs.readdirSync(sourceDir, { withFileTypes: true });
  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name);
    const targetPath = path.join(targetDir, entry.name);

    if (entry.isDirectory()) {
      copyDirectoryRecursive(sourcePath, targetPath);
    } else {
      fs.copyFileSync(sourcePath, targetPath);
    }
  }

  return true;
}

function removeDirectoryContents(targetDir) {
  if (!fs.existsSync(targetDir)) return;
  const entries = fs.readdirSync(targetDir, { withFileTypes: true });
  for (const entry of entries) {
    const entryPath = path.join(targetDir, entry.name);
    fs.rmSync(entryPath, { recursive: true, force: true });
  }
}

function replaceDirectory(sourceDir, targetDir) {
  if (!fs.existsSync(sourceDir)) return false;
  fs.mkdirSync(targetDir, { recursive: true });
  removeDirectoryContents(targetDir);
  copyDirectoryRecursive(sourceDir, targetDir);
  return true;
}

function replaceFileAtomic(sourcePath, targetPath) {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.restore-tmp-${Date.now()}`;
  fs.copyFileSync(sourcePath, tmpPath);
  fs.renameSync(tmpPath, targetPath);
}

function listBackupSnapshots() {
  const backupDir = ensureBackupDir();
  const entries = fs.readdirSync(backupDir, { withFileTypes: true });

  return entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('full-backup-'))
    .map((entry) => {
      const folder = path.join(backupDir, entry.name);
      const metadataPath = path.join(folder, 'backup-info.json');

      let metadata = null;
      if (fs.existsSync(metadataPath)) {
        try {
          metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
        } catch (_err) {
          metadata = null;
        }
      }

      const stat = fs.statSync(folder);
      return {
        name: entry.name,
        folder,
        createdAt: metadata?.createdAt || stat.birthtime.toISOString(),
        backupType: metadata?.backupType || 'full',
        dbFileCount: metadata?.dbFileCount || 0
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function resolveSnapshotPath(snapshotPath) {
  if (!snapshotPath || typeof snapshotPath !== 'string') {
    const err = new Error('snapshotPath is required');
    err.code = 'INVALID_SNAPSHOT_PATH';
    throw err;
  }

  const backupDir = ensureBackupDir();
  const resolvedBackupDir = path.resolve(backupDir);
  const resolvedInput = path.resolve(snapshotPath);

  if (!resolvedInput.startsWith(resolvedBackupDir + path.sep)) {
    const err = new Error('Snapshot path must be inside backup directory');
    err.code = 'SNAPSHOT_OUTSIDE_BACKUP_DIR';
    err.backupDir = resolvedBackupDir;
    throw err;
  }

  if (!fs.existsSync(resolvedInput) || !fs.statSync(resolvedInput).isDirectory()) {
    const err = new Error('Snapshot folder not found');
    err.code = 'SNAPSHOT_NOT_FOUND';
    err.snapshotPath = resolvedInput;
    throw err;
  }

  return resolvedInput;
}

function restoreDesktopBackup(snapshotPath) {
  const sourceSnapshotDir = resolveSnapshotPath(snapshotPath);
  const backendRoot = path.resolve(__dirname, '..');
  const projectRoot = path.resolve(backendRoot, '..');

  const sourceDbRoot = path.join(sourceSnapshotDir, 'backend-db');
  if (!fs.existsSync(sourceDbRoot)) {
    const err = new Error('Snapshot does not contain backend-db data');
    err.code = 'SNAPSHOT_INVALID';
    throw err;
  }

  // Create a rollback point before replacing active data.
  const preRestoreBackup = createDesktopBackup();

  const sourceDbFiles = walkFiles(sourceDbRoot).filter((filePath) => isDatabaseArtifact(path.basename(filePath)));

  if (!sourceDbFiles.length) {
    const err = new Error('No database files found in snapshot');
    err.code = 'SNAPSHOT_NO_DB_FILES';
    throw err;
  }

  const activeDbArtifacts = walkFiles(backendRoot, { skipDirs: new Set(['node_modules']) })
    .filter((filePath) => isDatabaseArtifact(path.basename(filePath)));

  // Remove stale DB artifacts first (keeps restore deterministic).
  activeDbArtifacts.forEach((filePath) => {
    try {
      fs.rmSync(filePath, { force: true });
    } catch (_err) {
      // If an open handle prevents deletion, replacement below still writes target files.
    }
  });

  const restoredDbFiles = [];
  sourceDbFiles.forEach((sourceFile) => {
    const relativePath = path.relative(sourceDbRoot, sourceFile);
    const targetFile = path.join(backendRoot, relativePath);
    replaceFileAtomic(sourceFile, targetFile);
    restoredDbFiles.push(targetFile);
  });

  const uploadsRestored = replaceDirectory(path.join(sourceSnapshotDir, 'uploads'), path.join(backendRoot, 'uploads'));

  const sourceEnv = path.join(sourceSnapshotDir, 'config', 'backend.env');
  const targetEnv = path.join(backendRoot, '.env');
  let envRestored = false;
  if (fs.existsSync(sourceEnv)) {
    replaceFileAtomic(sourceEnv, targetEnv);
    dotenv.config({ path: targetEnv, override: true });
    envRestored = true;
  }

  const sourceLogsDir = path.join(sourceSnapshotDir, 'logs');
  const restoredLogs = [];
  if (fs.existsSync(sourceLogsDir)) {
    const logFiles = walkFiles(sourceLogsDir);
    logFiles.forEach((sourceLog) => {
      const targetLog = path.join(projectRoot, path.basename(sourceLog));
      replaceFileAtomic(sourceLog, targetLog);
      restoredLogs.push(targetLog);
    });
  }

  db.reconnect();

  return {
    restoredFrom: sourceSnapshotDir,
    preRestoreBackup: preRestoreBackup.folder,
    restoredDbFiles,
    uploadsRestored,
    envRestored,
    restoredLogs,
    restartRequired: false
  };
}

function createDesktopBackup() {
  const { dbPath, dbWalPath, dbShmPath } = getDbPaths();
  const backendRoot = path.resolve(__dirname, '..');
  const projectRoot = path.resolve(backendRoot, '..');
  const backupDir = ensureBackupDir();
  const uploadsDir = path.resolve(backendRoot, 'uploads');

  if (!fs.existsSync(dbPath)) {
    const err = new Error('Database file not found');
    err.code = 'DB_NOT_FOUND';
    err.dbPath = dbPath;
    throw err;
  }

  const stamp = timestamp();
  const snapshotDir = path.join(backupDir, `full-backup-${stamp}`);
  fs.mkdirSync(snapshotDir, { recursive: true });

  const dbArtifacts = listDatabaseArtifacts(backendRoot, dbPath);
  const dbSnapshotRoot = path.join(snapshotDir, 'backend-db');
  const copiedDbFiles = dbArtifacts.map((filePath) => copyFilePreserveRelative(filePath, backendRoot, dbSnapshotRoot));

  const uploadsBackupPath = path.join(snapshotDir, 'uploads');
  const uploadsCopied = copyDirectoryRecursive(uploadsDir, uploadsBackupPath);

  const configDir = path.join(snapshotDir, 'config');
  fs.mkdirSync(configDir, { recursive: true });

  const backendEnvPath = path.join(backendRoot, '.env');
  let backendEnvCopied = false;
  if (fs.existsSync(backendEnvPath)) {
    fs.copyFileSync(backendEnvPath, path.join(configDir, 'backend.env'));
    backendEnvCopied = true;
  }

  const appLogs = [
    path.join(projectRoot, 'backend.log'),
    path.join(projectRoot, 'frontend.log')
  ];
  const logsDir = path.join(snapshotDir, 'logs');
  let copiedLogs = [];
  appLogs.forEach((logPath) => {
    if (!fs.existsSync(logPath)) return;
    fs.mkdirSync(logsDir, { recursive: true });
    const target = path.join(logsDir, path.basename(logPath));
    fs.copyFileSync(logPath, target);
    copiedLogs.push(target);
  });

  const walCopied = copiedDbFiles.some((filePath) => filePath.endsWith('.db-wal')) || fs.existsSync(dbWalPath);
  const shmCopied = copiedDbFiles.some((filePath) => filePath.endsWith('.db-shm')) || fs.existsSync(dbShmPath);

  const primaryDbRelative = path.relative(backendRoot, dbPath);
  const primaryDbBackupPath = path.join(dbSnapshotRoot, primaryDbRelative);

  const metadata = {
    createdAt: new Date().toISOString(),
    backupType: 'full',
    dbSource: dbPath,
    dbFiles: copiedDbFiles,
    dbFileCount: copiedDbFiles.length,
    primaryDbBackupPath,
    uploadsSource: uploadsDir,
    uploadsCopied,
    backendEnvCopied,
    copiedLogs,
    walCopied,
    shmCopied
  };

  fs.writeFileSync(path.join(snapshotDir, 'backup-info.json'), JSON.stringify(metadata, null, 2));

  return {
    folder: snapshotDir,
    file: primaryDbBackupPath,
    dbFiles: copiedDbFiles,
    dbFileCount: copiedDbFiles.length,
    uploadsPath: uploadsCopied ? uploadsBackupPath : null,
    uploadsCopied,
    backendEnvCopied,
    copiedLogs,
    walCopied,
    shmCopied
  };
}

module.exports = {
  createDesktopBackup,
  getBackupDir,
  listBackupSnapshots,
  restoreDesktopBackup
};
