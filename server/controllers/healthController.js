import mongoose from 'mongoose';

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Health check controller.
 * Reports API uptime and current MongoDB connection state.
 */
export const getHealthStatus = (req, res) => {
  const readyState = mongoose.connection.readyState;
  const dbState = DB_STATES[readyState] || 'unknown';
  const isDbConnected = readyState === 1;

  res.status(200).json({
    status: isDbConnected ? 'ok' : 'degraded',
    message: isDbConnected
      ? 'Server and database are running'
      : 'Server is running, but database is not connected',
    database: dbState,
    dbConnected: isDbConnected,
    timestamp: new Date().toISOString(),
  });
};
