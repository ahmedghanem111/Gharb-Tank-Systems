import type { Request, Response } from 'express';
import {
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import { StockAdjustmentModel } from '../models/StockAdjustment.model.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as adjustmentService from '../services/stockAdjustment.service.js';
import { NotFoundError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function loadAdjustmentScoped(id: string, companyId: string, req: Request) {
  const doc = await StockAdjustmentModel.findOne({ _id: id, companyId }).lean();
  if (!doc) throw new NotFoundError('StockAdjustment');
  assertWarehouseAccess(req, String(doc.warehouseId));
  return doc;
}

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));
  const { items, meta } = await adjustmentService.listStockAdjustments(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const data = await adjustmentService.getStockAdjustmentById(String(req.params.id), companyId);
  const whId = (data.warehouseId as unknown as { _id?: unknown })?._id ?? data.warehouseId;
  assertWarehouseAccess(req, String(whId));
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  assertWarehouseAccess(req, String(req.body.warehouseId));
  const data = await adjustmentService.createStockAdjustment(
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.status(201).json({ success: true, data });
});

export const submit = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadAdjustmentScoped(String(req.params.id), companyId, req);
  const data = await adjustmentService.submitStockAdjustment(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const approve = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadAdjustmentScoped(String(req.params.id), companyId, req);
  const data = await adjustmentService.approveStockAdjustment(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const post = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadAdjustmentScoped(String(req.params.id), companyId, req);
  const data = await adjustmentService.postStockAdjustment(
    String(req.params.id),
    companyId,
    req.body.idempotencyKey,
    buildAuditActor(req.context)
  );
  res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadAdjustmentScoped(String(req.params.id), companyId, req);
  const data = await adjustmentService.cancelStockAdjustment(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const reverse = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadAdjustmentScoped(String(req.params.id), companyId, req);
  const data = await adjustmentService.reversePostedStockAdjustment(
    String(req.params.id),
    companyId,
    req.body.idempotencyKey,
    req.body.reason,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});
