import type { Request, Response } from 'express';
import {
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import { BatchModel } from '../models/Batch.model.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as trackingService from '../services/tracking.service.js';
import { NotFoundError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listBatches = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));
  const { items, meta } = await trackingService.listBatches(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const updateBatchStatus = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const batch = await BatchModel.findOne({ _id: String(req.params.id), companyId }).lean();
  if (!batch) throw new NotFoundError('Batch');
  assertWarehouseAccess(req, String(batch.warehouseId));

  const data = await trackingService.updateBatchStatus(
    String(req.params.id),
    companyId,
    req.body.status,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const listSerials = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));
  const { items, meta } = await trackingService.listSerials(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});
