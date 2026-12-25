import dns from 'node:dns';
import mongoose from 'mongoose';
import env from './env.js';

const CONNECTION_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Configures reliable public DNS servers before Mongoose resolves SRV records
 * (prevents querySrv ECONNREFUSED on networks whose local resolver blocks SRV).
 */
function configureDnsForAtlas() {
  if (env.mongodbUri.startsWith('mongodb+srv://')) {
    dns.setServers(['8.8.8.8', '8.8.4.4']);
  }
}

/**
 * Connects to MongoDB using Mongoose.
 * Throws an error if MONGODB_URI is missing or connection fails so the server
 * never starts silently without a database connection.
 */
export async function connectDatabase() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is not configured in backend/.env');
  }

  configureDnsForAtlas();

  try {
    const conn = await mongoose.connect(env.mongodbUri, {
      dbName: env.mongodbDbName,
      serverSelectionTimeoutMS: 10000,
    });

    console.log(
      `[DB] MongoDB connected: ${conn.connection.host} (db: ${conn.connection.name})`
    );

    return {
      connected: true,
      message: `Connected to ${conn.connection.host}`,
    };
  } catch (error) {
    console.error(`[DB] MongoDB connection error: ${error.message}`);
    throw error;
  }
}

/**
 * Returns the current Mongoose connection status label.
 * @returns {string}
 */
export function getDatabaseStatus() {
  return CONNECTION_STATES[mongoose.connection.readyState] || 'unknown';
}
