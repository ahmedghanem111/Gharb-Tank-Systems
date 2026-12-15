import type { Request, Response } from 'express';
import {
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import { StockCountModel } from '../models/StockCount.model.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as countService from '../services/stockCount.service.js';
import { NotFoundError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function loadCountScoped(id: string, companyId: string, req: Request) {
  const doc = await StockCountModel.findOne({ _id: id, companyId }).lean();
  if (!doc) throw new NotFoundError('StockCount');
  assertWarehouseAccess(req, String(doc.warehouseId));
  return doc;
}

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));
  const reveal = (req.context?.permissions ?? []).includes('stocktaking.approve');
  const { items, meta } = await countService.listStockCounts(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req),
    reveal
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const reveal = (req.context?.permissions ?? []).includes('stocktaking.approve');
  const data = await countService.getStockCountById(String(req.params.id), companyId, reveal);
  const whId = (data.warehouseId as unknown as { _id?: unknown })?._id ?? data.warehouseId;
  assertWarehouseAccess(req, String(whId));
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  assertWarehouseAccess(req, String(req.body.warehouseId));
  const data = await countService.createStockCount(
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.status(201).json({ success: true, data });
});

export const recordCounts = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadCountScoped(String(req.params.id), companyId, req);
  const reveal = (req.context?.permissions ?? []).includes('stocktaking.approve');
  const data = await countService.recordPhysicalCounts(
    String(req.params.id),
    companyId,
    req.body.counts,
    buildAuditActor(req.context),
    reveal
  );
  res.json({ success: true, data });
});

export const submit = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadCountScoped(String(req.params.id), companyId, req);
  const data = await countService.submitStockCount(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const requestRecount = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadCountScoped(String(req.params.id), companyId, req);
  const data = await countService.requestStockCountRecount(
    String(req.params.id),
    companyId,
    req.body.itemIds,
    req.body.notes,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const approve = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadCountScoped(String(req.params.id), companyId, req);
  const data = await countService.approveStockCount(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const reconcile = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadCountScoped(String(req.params.id), companyId, req);
  const data = await countService.approveAndReconcileStockCount(
    String(req.params.id),
    companyId,
    req.body.idempotencyKey,
    req.body.notes,
    buildAuditActor(req.context)
  );
  res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadCountScoped(String(req.params.id), companyId, req);
  const data = await countService.cancelStockCount(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});
