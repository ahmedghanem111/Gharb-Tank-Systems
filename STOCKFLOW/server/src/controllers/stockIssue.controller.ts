import type { Request, Response } from 'express';
import {
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import { StockIssueModel } from '../models/StockIssue.model.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as stockIssueService from '../services/stockIssue.service.js';
import { NotFoundError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function loadIssueScoped(id: string, companyId: string, req: Request) {
  const doc = await StockIssueModel.findOne({ _id: id, companyId }).lean();
  if (!doc) throw new NotFoundError('StockIssue');
  assertWarehouseAccess(req, String(doc.warehouseId));
  return doc;
}

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));
  const { items, meta } = await stockIssueService.listStockIssues(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const data = await stockIssueService.getStockIssueById(String(req.params.id), companyId);
  const whId = (data.warehouseId as unknown as { _id?: unknown })?._id ?? data.warehouseId;
  assertWarehouseAccess(req, String(whId));
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  assertWarehouseAccess(req, String(req.body.warehouseId));
  const data = await stockIssueService.createStockIssue(
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.status(201).json({ success: true, data });
});

export const submit = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadIssueScoped(String(req.params.id), companyId, req);
  const data = await stockIssueService.submitStockIssue(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const approve = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadIssueScoped(String(req.params.id), companyId, req);
  const data = await stockIssueService.approveStockIssue(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const post = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadIssueScoped(String(req.params.id), companyId, req);
  const data = await stockIssueService.postStockIssue(
    String(req.params.id),
    companyId,
    req.body.idempotencyKey,
    buildAuditActor(req.context)
  );
  res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadIssueScoped(String(req.params.id), companyId, req);
  const data = await stockIssueService.cancelStockIssue(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const reverse = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadIssueScoped(String(req.params.id), companyId, req);
  const data = await stockIssueService.reversePostedStockIssue(
    String(req.params.id),
    companyId,
    req.body.idempotencyKey,
    req.body.reason,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});
