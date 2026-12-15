import type { Request, Response } from 'express';
import {
  assertCompanyAccess,
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import * as warehouseService from '../services/warehouse.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const { items, meta } = await warehouseService.listWarehouses(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const data = await warehouseService.getWarehouseById(String(req.params.id));
  assertCompanyAccess(req, data.companyId);
  assertWarehouseAccess(req, String(data._id));
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await warehouseService.createWarehouse({ ...req.body, companyId });
  res.status(201).json({ success: true, data });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const existing = await warehouseService.getWarehouseById(String(req.params.id));
  assertCompanyAccess(req, existing.companyId);
  assertWarehouseAccess(req, String(existing._id));
  const data = await warehouseService.updateWarehouse(String(req.params.id), req.body);
  res.json({ success: true, data });
});
