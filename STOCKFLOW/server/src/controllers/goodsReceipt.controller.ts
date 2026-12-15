import type { Request, Response } from 'express';
import {
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as grnService from '../services/goodsReceipt.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));
  const { items, meta } = await grnService.listGoodsReceipts(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const data = await grnService.getGoodsReceiptById(String(req.params.id), companyId);
  const whId = (data.warehouseId as unknown as { _id?: unknown })?._id ?? data.warehouseId;
  assertWarehouseAccess(req, String(whId));
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  assertWarehouseAccess(req, String(req.body.warehouseId));
  const data = await grnService.createGoodsReceipt(
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.status(201).json({ success: true, data });
});

export const inspect = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const existing = await grnService.getGoodsReceiptById(String(req.params.id), companyId);
  const whId = (existing.warehouseId as unknown as { _id?: unknown })?._id ?? existing.warehouseId;
  assertWarehouseAccess(req, String(whId));
  const data = await grnService.inspectGoodsReceipt(
    String(req.params.id),
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const post = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const existing = await grnService.getGoodsReceiptById(String(req.params.id), companyId);
  const whId = (existing.warehouseId as unknown as { _id?: unknown })?._id ?? existing.warehouseId;
  assertWarehouseAccess(req, String(whId));
  const data = await grnService.postGoodsReceipt(
    String(req.params.id),
    companyId,
    req.body.idempotencyKey,
    buildAuditActor(req.context)
  );
  res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const existing = await grnService.getGoodsReceiptById(String(req.params.id), companyId);
  const whId = (existing.warehouseId as unknown as { _id?: unknown })?._id ?? existing.warehouseId;
  assertWarehouseAccess(req, String(whId));
  const data = await grnService.cancelGoodsReceipt(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});
