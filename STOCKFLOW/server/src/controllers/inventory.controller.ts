import type { Request, Response } from 'express';
import {
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import { StockReservationModel } from '../models/StockReservation.model.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as inventoryService from '../services/inventory.service.js';
import * as stockEngineService from '../services/stockEngine.service.js';
import * as stockReservationService from '../services/stockReservation.service.js';
import { NotFoundError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listBalances = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) {
    assertWarehouseAccess(req, String(req.query.warehouseId));
  }
  const { items, meta } = await inventoryService.listInventoryBalances(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const listMovements = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) {
    assertWarehouseAccess(req, String(req.query.warehouseId));
  }
  const { items, meta } = await inventoryService.listStockMovements(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const postTransaction = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  assertWarehouseAccess(req, String(req.body.warehouseId));
  const actor = buildAuditActor(req.context);
  const result = await stockEngineService.postStockTransaction(
    { ...req.body, companyId },
    actor
  );
  res.status(result.idempotentReplay ? 200 : 201).json({
    success: true,
    data: result,
  });
});

export const reverseTransaction = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const actor = buildAuditActor(req.context);
  const result = await stockEngineService.reverseStockTransaction(
    { ...req.body, companyId },
    actor
  );
  res.status(result.idempotentReplay ? 200 : 201).json({
    success: true,
    data: result,
  });
});

export const listReservations = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) {
    assertWarehouseAccess(req, String(req.query.warehouseId));
  }
  const { items, meta } = await stockReservationService.listReservations(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const createReservation = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  assertWarehouseAccess(req, String(req.body.warehouseId));
  const actor = buildAuditActor(req.context);
  const result = await stockReservationService.reserveStock(
    { ...req.body, companyId },
    actor
  );
  res.status(result.idempotentReplay ? 200 : 201).json({
    success: true,
    data: result,
  });
});

export const releaseReservation = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const existing = await StockReservationModel.findOne({
    _id: String(req.params.id),
    companyId,
  }).lean();
  if (!existing) throw new NotFoundError('StockReservation');
  assertWarehouseAccess(req, String(existing.warehouseId));

  const actor = buildAuditActor(req.context);
  const result = await stockReservationService.releaseReservation(
    {
      ...req.body,
      companyId,
      reservationId: String(req.params.id),
    },
    actor
  );
  res.status(200).json({
    success: true,
    data: result,
  });
});
