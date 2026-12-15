import type { Request, Response } from 'express';
import { assertCompanyAccess, resolveScopedCompanyId } from '../middleware/auth.js';
import * as categoryService from '../services/category.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const { items, meta } = await categoryService.listCategories(
    req.query as Record<string, unknown>,
    companyId
  );
  res.json({ success: true, data: items, meta });
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const data = await categoryService.getCategoryById(String(req.params.id));
  assertCompanyAccess(req, data.companyId);
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await categoryService.createCategory({ ...req.body, companyId });
  res.status(201).json({ success: true, data });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const existing = await categoryService.getCategoryById(String(req.params.id));
  assertCompanyAccess(req, existing.companyId);
  const data = await categoryService.updateCategory(String(req.params.id), req.body);
  res.json({ success: true, data });
});
