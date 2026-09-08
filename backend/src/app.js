const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const authRoutes = require('./routes/auth');
const vehicleRoutes = require('./routes/vehicles');

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '20kb', strict: false }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }), authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Request body must be valid JSON.' });
  if (error.code === 11000) {
    const message = error.keyPattern?.email
      ? 'An account with this email already exists.'
      : 'A vehicle with this registration number already exists.';
    return res.status(409).json({ message });
  }
  if (error.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(error.errors).map((item) => item.message).join(' ') });
  }
  if (error.name === 'CastError') return res.status(400).json({ message: 'The requested record is not valid.' });
  console.error(error);
  return res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

module.exports = app;
