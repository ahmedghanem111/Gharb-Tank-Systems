import type { Request, Response } from 'express';
import * as healthService from '../services/health.service.js';

export function checkHealth(_req: Request, res: Response): void {
  const health = healthService.getHealthStatus();
  const statusCode = health.database.connected ? 200 : 503;
  res.status(statusCode).json({
    success: health.database.connected,
    data: health,
  });
}
