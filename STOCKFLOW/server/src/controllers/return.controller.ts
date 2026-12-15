import type { Request, Response } from 'express';
import {
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import { ReturnModel } from '../models/Return.model.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as returnService from '../services/return.service.js';
import { NotFoundError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function loadReturnScoped(id: string, companyId: string, req: Request) {
  const doc = await ReturnModel.findOne({ _id: id, companyId }).lean();
  if (!doc) throw new NotFoundError('Return');
  assertWarehouseAccess(req, String(doc.warehouseId));
  return doc;
}

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));
  const { items, meta } = await returnService.listReturns(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const data = await returnService.getReturnById(String(req.params.id), companyId);
  const whId = (data.warehouseId as unknown as { _id?: unknown })?._id ?? data.warehouseId;
  assertWarehouseAccess(req, String(whId));
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  assertWarehouseAccess(req, String(req.body.warehouseId));
  const data = await returnService.createReturn(
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.status(201).json({ success: true, data });
});

export const submit = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadReturnScoped(String(req.params.id), companyId, req);
  const data = await returnService.submitReturn(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const inspect = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadReturnScoped(String(req.params.id), companyId, req);
  const data = await returnService.inspectReturn(
    String(req.params.id),
    companyId,
    req.body.items,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const decide = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadReturnScoped(String(req.params.id), companyId, req);
  const data = await returnService.decideReturn(
    String(req.params.id),
    companyId,
    req.body.decision,
    req.body.notes,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const post = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadReturnScoped(String(req.params.id), companyId, req);
  const data = await returnService.postReturn(
    String(req.params.id),
    companyId,
    req.body.idempotencyKey,
    buildAuditActor(req.context)
  );
  res.status(data.idempotentReplay ? 200 : 201).json({ success: true, data });
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadReturnScoped(String(req.params.id), companyId, req);
  const data = await returnService.cancelReturn(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const reverse = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  await loadReturnScoped(String(req.params.id), companyId, req);
  const data = await returnService.reversePostedReturn(
    String(req.params.id),
    companyId,
    req.body.idempotencyKey,
    req.body.reason,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});
