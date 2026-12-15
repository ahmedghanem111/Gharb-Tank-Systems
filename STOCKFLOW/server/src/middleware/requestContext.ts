import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Initializes correlation ID and request IP before authentication middleware runs.
 * Does NOT grant company or user privileges; requireAuth() must populate authenticated identity.
 */
export function attachRequestContext(req: Request, _res: Response, next: NextFunction): void {
  req.context = {
    requestId: req.header('x-request-id') ?? crypto.randomUUID(),
    permissions: [],
    actorType: 'unauthenticated_dev_context',
    ipAddress: req.ip || undefined,
  };
  next();
}
