const mongoose = require('mongoose');
const axios = require('axios');
const { asyncHandler } = require('../middlewares/errorHandler');

/**
 * GET /api/health
 * Check MongoDB and Python FastAPI connectivity without exposing credentials.
 */
const getHealth = asyncHandler(async (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  let dbStatus = 'disconnected';
  if (dbReady && mongoose.connection.db) {
    await mongoose.connection.db.admin().ping();
    dbStatus = 'connected';
  }

  const pythonUrl = process.env.PYTHON_SERVICE_URL || 'http://127.0.0.1:8000';
  let pythonStatus = 'unreachable';
  try {
    const pyRes = await axios.get(`${pythonUrl}/health`, { timeout: 2000 });
    if (pyRes.status === 200 && pyRes.data && pyRes.data.status === 'ok') {
      pythonStatus = 'connected';
    }
  } catch {
    pythonStatus = 'unreachable';
  }

  const statusCode = dbStatus === 'connected' ? 200 : 503;
  return res.status(statusCode).json({
    status: dbStatus === 'connected' ? 'ok' : 'degraded',
    backend: 'connected',
    database: dbStatus,
    pythonService: pythonStatus,
  });
});

module.exports = {
  getHealth,
};
