import { getDatabaseStatus } from '../config/database.js';
import { env } from '../config/env.js';

export function getHealthStatus() {
  const db = getDatabaseStatus();
  return {
    status: db.connected ? 'ok' : 'degraded',
    service: 'stockflow-api',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    database: db,
  };
}
