import type { Request, Response } from 'express';
import { resolveScopedCompanyId } from '../middleware/auth.js';
import { buildAuditActor, recordAuditEvent } from '../services/audit.service.js';
import * as settingsService from '../services/settings.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const get = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const data = await settingsService.getStoreSettings(companyId);
  res.json({ success: true, data });
});

export const upsert = asyncHandler(async (req: Request, res: Response) => {
  const { companyId: requestedCompanyId, ...payload } = req.body as {
    companyId?: string;
  } & Record<string, unknown>;
  const companyId = resolveScopedCompanyId(req, requestedCompanyId);
  const data = await settingsService.upsertStoreSettings(companyId, payload);
  await recordAuditEvent({
    companyId,
    actor: buildAuditActor(req.context),
    action: 'UPDATE_STORE_SETTINGS',
    module: 'Settings',
    recordLabel: 'StoreSettings',
    newValues: payload,
    outcome: 'success',
  });
  res.json({ success: true, data });
});
