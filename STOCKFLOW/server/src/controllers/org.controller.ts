import type { Request, Response } from 'express';
import { resolveScopedCompanyId } from '../middleware/auth.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as orgService from '../services/org.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listCompanies = asyncHandler(async (req: Request, res: Response) => {
  const isSuperAdmin = req.context?.roleName === 'Super Admin';
  const { items, meta } = await orgService.listCompanies(
    req.query as Record<string, unknown>,
    req.context?.companyId ? String(req.context.companyId) : undefined,
    isSuperAdmin
  );
  res.json({ success: true, data: items, meta });
});

export const createCompany = asyncHandler(async (req: Request, res: Response) => {
  const data = await orgService.createCompany(req.body, buildAuditActor(req.context));
  res.status(201).json({ success: true, data });
});

export const updateCompany = asyncHandler(async (req: Request, res: Response) => {
  const data = await orgService.updateCompany(
    String(req.params.id),
    req.body,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const listBranches = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const { items, meta } = await orgService.listBranches(
    req.query as Record<string, unknown>,
    companyId
  );
  res.json({ success: true, data: items, meta });
});

export const createBranch = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await orgService.createBranch(companyId, req.body, buildAuditActor(req.context));
  res.status(201).json({ success: true, data });
});

export const updateBranch = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await orgService.updateBranch(
    String(req.params.id),
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const listUnits = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const { items, meta } = await orgService.listUnits(
    req.query as Record<string, unknown>,
    companyId
  );
  res.json({ success: true, data: items, meta });
});

export const createUnit = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await orgService.createUnit(companyId, req.body, buildAuditActor(req.context));
  res.status(201).json({ success: true, data });
});

export const updateUnit = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await orgService.updateUnit(
    String(req.params.id),
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});
