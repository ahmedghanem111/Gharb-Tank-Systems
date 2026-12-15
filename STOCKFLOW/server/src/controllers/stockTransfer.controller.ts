import type { Request, Response } from 'express';
import {
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import { StockTransferModel } from '../models/StockTransfer.model.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as transferService from '../services/stockTransfer.service.js';
import { NotFoundError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const { items, meta } = await transferService.listStockTransfers(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const data = await transferService.getStockTransferById(String(req.params.id), companyId);
  const srcWhId =
    (data.sourceWarehouseId as unknown as { _id?: unknown })?._id ?? data.sourceWarehouseId;
  const dstWhId =
    (data.destinationWarehouseId as unknown as { _id?: unknown })?._id ??
    data.destinationWarehouseId;
  const allowed = getAllowedWarehouseIds(req);
  if (allowed && !allowed.includes(String(srcWhId)) && !allowed.includes(String(dstWhId))) {
    assertWarehouseAccess(req, String(srcWhId));
  }
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  assertWarehouseAccess(req, String(req.body.sourceWarehouseId));
  const data = await transferService.createStockTransfer(
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.status(201).json({ success: true, data });
});

export const submit = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const trf = await StockTransferModel.findOne({ _id: String(req.params.id), companyId }).lean();
  if (!trf) throw new NotFoundError('StockTransfer');
  assertWarehouseAccess(req, String(trf.sourceWarehouseId));
  const data = await transferService.submitStockTransfer(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const approve = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const trf = await StockTransferModel.findOne({ _id: String(req.params.id), companyId }).lean();
  if (!trf) throw new NotFoundError('StockTransfer');
  assertWarehouseAccess(req, String(trf.sourceWarehouseId));
  const data = await transferService.approveStockTransfer(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const dispatch = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const trf = await StockTransferModel.findOne({ _id: String(req.params.id), companyId }).lean();
  if (!trf) throw new NotFoundError('StockTransfer');
  assertWarehouseAccess(req, String(trf.sourceWarehouseId));
  const data = await transferService.dispatchStockTransfer(
    String(req.params.id),
    companyId,
    req.body.idempotencyKey,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const receive = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const trf = await StockTransferModel.findOne({ _id: String(req.params.id), companyId }).lean();
  if (!trf) throw new NotFoundError('StockTransfer');
  assertWarehouseAccess(req, String(trf.destinationWarehouseId));
  const data = await transferService.receiveStockTransfer(
    String(req.params.id),
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const trf = await StockTransferModel.findOne({ _id: String(req.params.id), companyId }).lean();
  if (!trf) throw new NotFoundError('StockTransfer');
  assertWarehouseAccess(req, String(trf.sourceWarehouseId));
  const data = await transferService.cancelStockTransfer(
    String(req.params.id),
    companyId,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const closeDiscrepancy = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const trf = await StockTransferModel.findOne({ _id: String(req.params.id), companyId }).lean();
  if (!trf) throw new NotFoundError('StockTransfer');
  const allowed = getAllowedWarehouseIds(req);
  if (
    allowed &&
    !allowed.includes(String(trf.sourceWarehouseId)) &&
    !allowed.includes(String(trf.destinationWarehouseId))
  ) {
    assertWarehouseAccess(req, String(trf.sourceWarehouseId));
  }
  const data = await transferService.closeTransferWithDiscrepancy(
    String(req.params.id),
    companyId,
    req.body.reason,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const reverse = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const trf = await StockTransferModel.findOne({ _id: String(req.params.id), companyId }).lean();
  if (!trf) throw new NotFoundError('StockTransfer');
  assertWarehouseAccess(req, String(trf.sourceWarehouseId));
  const data = await transferService.reverseDispatchedTransfer(
    String(req.params.id),
    companyId,
    req.body.idempotencyKey,
    req.body.reason,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});
