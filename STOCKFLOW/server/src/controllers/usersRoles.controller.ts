import type { Request, Response } from 'express';
import { resolveScopedCompanyId } from '../middleware/auth.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as usersRolesService from '../services/usersRoles.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const { items, meta } = await usersRolesService.listUsers(
    req.query as Record<string, unknown>,
    companyId
  );
  res.json({ success: true, data: items, meta });
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await usersRolesService.createUser(companyId, req.body, buildAuditActor(req.context));
  res.status(201).json({ success: true, data });
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await usersRolesService.updateUser(
    String(req.params.id),
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const listRoles = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const data = await usersRolesService.listRoles(companyId);
  res.json({ success: true, data });
});

export const createRole = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await usersRolesService.createRole(companyId, req.body, buildAuditActor(req.context));
  res.status(201).json({ success: true, data });
});

export const updateRole = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req, req.body?.companyId);
  const data = await usersRolesService.updateRole(
    String(req.params.id),
    companyId,
    req.body,
    buildAuditActor(req.context)
  );
  res.json({ success: true, data });
});

export const listPermissions = asyncHandler(async (_req: Request, res: Response) => {
  const data = await usersRolesService.listPermissions();
  res.json({ success: true, data });
});

export const listAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const { items, meta } = await usersRolesService.listAuditLogs(
    req.query as Record<string, unknown>,
    companyId
  );
  res.json({ success: true, data: items, meta });
});
