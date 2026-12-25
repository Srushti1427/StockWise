import { getDatabaseStatus } from '../config/db.js';
import env from '../config/env.js';

/**
 * Builds the system health payload for monitoring and readiness checks.
 * @returns {object} Health status details.
 */
export function getHealthStatus() {
  return {
    status: 'ok',
    service: 'stockwise-api',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      status: getDatabaseStatus(),
      configured: Boolean(env.mongodbUri),
    },
  };
}
