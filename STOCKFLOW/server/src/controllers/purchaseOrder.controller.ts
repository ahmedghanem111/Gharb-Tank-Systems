import type { Request, Response } from 'express';
import {
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as poService from '../services/purchaseOrder.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));
  const { items, meta } = await poService.listPurchaseOrders(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const data = await poService.getPurchaseOrderById(String(req.params.id), companyId);
  const whId = (data.warehouseId as unknown as { _id?: unknown })?._id ?? data.warehouseId;
  assertWarehouseAccess(req, String(whId));
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  assertWarehouseAccess(req, String(req.body.warehouseId));
  const data = await poService.createPurchaseOrder(companyId, req.body, buildAuditActor(req.context));
  res.status(201).json({ success: true, data });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const existing = await poService.getPurchaseOrderById(String(req.params.id), companyId);
  const whId = (existing.warehouseId as unknown as { _id?: unknown })?._id ?? existing.warehouseId;
  assertWarehouseAccess(req, String(whId));
  const data = await poService.updatePurchaseOrderDraft(
    String(req.params.id),
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const submit = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const existing = await poService.getPurchaseOrderById(String(req.params.id), companyId);
  const whId = (existing.warehouseId as unknown as { _id?: unknown })?._id ?? existing.warehouseId;
  assertWarehouseAccess(req, String(whId));
  const data = await poService.submitPurchaseOrder(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const approve = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const existing = await poService.getPurchaseOrderById(String(req.params.id), companyId);
  const whId = (existing.warehouseId as unknown as { _id?: unknown })?._id ?? existing.warehouseId;
  assertWarehouseAccess(req, String(whId));
  const data = await poService.approvePurchaseOrder(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const existing = await poService.getPurchaseOrderById(String(req.params.id), companyId);
  const whId = (existing.warehouseId as unknown as { _id?: unknown })?._id ?? existing.warehouseId;
  assertWarehouseAccess(req, String(whId));
  const data = await poService.cancelPurchaseOrder(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});
