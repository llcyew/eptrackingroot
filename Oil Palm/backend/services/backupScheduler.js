const { createDesktopBackup, getBackupDir } = require('./backupService');

let schedulerInitialized = false;

function getDailyBackupTime() {
  const raw = process.env.BACKUP_TIME || '02:00';
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw);
  if (!match) return { hour: 2, minute: 0 };

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (Number.isNaN(hour) || Number.isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return { hour: 2, minute: 0 };
  }

  return { hour, minute };
}

function msUntilNextRun(hour, minute) {
  const now = new Date();
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);

  if (next <= now) {
    next.setDate(next.getDate() + 1);
  }

  return next.getTime() - now.getTime();
}

function runAndReschedule(hour, minute) {
  setTimeout(() => {
    try {
      const result = createDesktopBackup();
      console.log(`[backup] Daily backup created: ${result.folder}`);
    } catch (err) {
      console.error('[backup] Daily backup failed:', err.message);
    }

    // Re-arm for the next day.
    runAndReschedule(hour, minute);
  }, msUntilNextRun(hour, minute));
}

function startDailyBackupScheduler() {
  if (schedulerInitialized) return;
  schedulerInitialized = true;

  if (process.env.BACKUP_ENABLED === 'false') {
    console.log('[backup] Daily backup scheduler disabled by BACKUP_ENABLED=false');
    return;
  }

  const { hour, minute } = getDailyBackupTime();
  const folder = getBackupDir();

  console.log(`[backup] Daily backup scheduler enabled at ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} -> ${folder}`);
  runAndReschedule(hour, minute);
}

module.exports = { startDailyBackupScheduler };
