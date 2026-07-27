const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();
const { initDB } = require('./models/schema');

const app = express();

function parseAllowedOrigins() {
  return (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

const allowedOrigins = parseAllowedOrigins();

function corsOriginHandler(origin, callback) {
  // Allow non-browser, same-origin, and serverless rewrite requests with no Origin header.
  if (!origin) {
    callback(null, true);
    return;
  }

  if (!allowedOrigins.length) {
    callback(null, true);
    return;
  }

  if (allowedOrigins.includes(origin)) {
    callback(null, true);
    return;
  }

  callback(new Error(`CORS blocked for origin: ${origin}`));
}

// Initialize database connection/schema once per process or function cold start.
initDB();

app.use(cors({
  origin: corsOriginHandler,
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ limit: '1mb', extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get(['/health', '/api/health'], (_req, res) => {
  res.status(200).json({
    status: 'ok',
    build: 'netlify-async-login-overview-20260701'
  });
});

const authRoutes = require('./routes/authRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const stockRoutes = require('./routes/stockRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const moduleRoutes = require('./routes/moduleRoutes');
const logRoutes = require('./routes/logRoutes');
const registerRoutes = require('./routes/registerRoutes');
const seedlingRoutes = require('./routes/seedlingRoutes');
const fieldRoutes = require('./routes/fieldRoutes');
const systemRoutes = require('./routes/systemRoutes');

app.use('/api/auth', authRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/modules', moduleRoutes);
app.use('/api/logs', logRoutes);
app.use('/api/registers', registerRoutes);
app.use('/api/seedlings', seedlingRoutes);
app.use('/api/fields', fieldRoutes);
app.use('/api/system', systemRoutes);

app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Internal Server Error', error: err.message });
});

module.exports = app;
