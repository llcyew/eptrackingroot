require('dotenv').config();
const { startDailyBackupScheduler } = require('./services/backupScheduler');
const app = require('./app');
const PORT = process.env.PORT || 5000;
startDailyBackupScheduler();

// Listen on all interfaces so local dev, tunnels, and hosted containers can reach the API.
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Inventory Backend running at http://localhost:${PORT}`);
  console.log(`Backend API listening on port ${PORT}`);
});
