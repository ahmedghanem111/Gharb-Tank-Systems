import type { Request, Response } from 'express';
import {
  assertCompanyAccess,
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import * as locationService from '../services/location.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) {
    assertWarehouseAccess(req, String(req.query.warehouseId));
  }
  const { items, meta } = await locationService.listLocations(
    req.query as Record<string, unknown>,
    companyId,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const data = await locationService.getLocationById(String(req.params.id));
  assertCompanyAccess(req, data.companyId);
  assertWarehouseAccess(req, String(data.warehouseId));
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  assertWarehouseAccess(req, String(req.body.warehouseId));
  const data = await locationService.createLocation({ ...req.body, companyId });
  res.status(201).json({ success: true, data });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const existing = await locationService.getLocationById(String(req.params.id));
  assertCompanyAccess(req, existing.companyId);
  assertWarehouseAccess(req, String(existing.warehouseId));
  const data = await locationService.updateLocation(String(req.params.id), req.body);
  res.json({ success: true, data });
});
