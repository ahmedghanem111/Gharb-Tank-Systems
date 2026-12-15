import type { Request, Response } from 'express';
import { assertCompanyAccess, resolveScopedCompanyId } from '../middleware/auth.js';
import * as brandService from '../services/brand.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const { items, meta } = await brandService.listBrands(
    req.query as Record<string, unknown>,
    companyId
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const data = await brandService.getBrandById(String(req.params.id));
  assertCompanyAccess(req, data.companyId);
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await brandService.createBrand({ ...req.body, companyId });
  res.status(201).json({ success: true, data });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const existing = await brandService.getBrandById(String(req.params.id));
  assertCompanyAccess(req, existing.companyId);
  const data = await brandService.updateBrand(String(req.params.id), req.body);
  res.json({ success: true, data });
});
