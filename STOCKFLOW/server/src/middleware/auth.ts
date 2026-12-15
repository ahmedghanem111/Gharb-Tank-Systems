import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { RoleModel } from '../models/Role.model.js';
import { UserModel } from '../models/User.model.js';
import { WarehouseModel } from '../models/Warehouse.model.js';
import { buildAuditActor, recordAuditEvent } from '../services/audit.service.js';
import { ForbiddenError, UnauthorizedError } from '../utils/AppError.js';

export interface AccessTokenPayload {
  sub: string;
  companyId: string;
  roleId: string;
  iat: number;
  exp: number;
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid Authorization header');
    }

    const token = authHeader.slice(7).trim();
    let decoded: AccessTokenPayload;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    } catch {
      throw new UnauthorizedError('Invalid or expired access token');
    }

    const user = await UserModel.findById(decoded.sub).lean();
    if (!user || user.status !== 'active') {
      throw new UnauthorizedError('User account is inactive or no longer exists');
    }

    if (user.passwordChangedAt) {
      const changedSec = Math.floor(new Date(user.passwordChangedAt).getTime() / 1000);
      if (decoded.iat < changedSec) {
        throw new UnauthorizedError('Session invalidated after password change. Please log in again.');
      }
    }

    const role = await RoleModel.findById(user.roleId).lean();
    if (!role) {
      throw new UnauthorizedError('Assigned role no longer exists');
    }

    let scopedWarehouseIds = (user.scopedWarehouseIds ?? []).map((id) => String(id));
    if (user.scopeType === 'branch' && user.branchId) {
      const branchWarehouses = await WarehouseModel.find({
        companyId: user.companyId,
        branchId: user.branchId,
      })
        .select('_id')
        .lean();
      scopedWarehouseIds = branchWarehouses.map((w) => String(w._id));
    }

    req.context = {
      requestId: req.context?.requestId ?? 'unknown',
      ipAddress: req.ip || req.context?.ipAddress,
      actorType: 'authenticated_user',
      userId: String(user._id),
      userName: user.fullName,
      companyId: String(user.companyId),
      branchId: user.branchId ? String(user.branchId) : undefined,
      scopeType: user.scopeType,
      warehouseIds: scopedWarehouseIds,
      roleId: String(role._id),
      roleName: role.name,
      permissions: role.permissions ?? [],
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(...required: string[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.context || req.context.actorType !== 'authenticated_user') {
        throw new UnauthorizedError('Authentication required');
      }

      const granted = new Set(req.context.permissions);
      const hasAll = required.every((p) => granted.has(p));
      if (!hasAll) {
        if (req.context.companyId) {
          await recordAuditEvent({
            companyId: String(req.context.companyId),
            actor: buildAuditActor(req.context),
            action: 'ACCESS_DENIED',
            module: 'Security',
            recordLabel: `${req.method} ${req.originalUrl}`,
            newValues: { requiredPermissions: required },
            outcome: 'denied',
          }).catch(() => undefined);
        }
        throw new ForbiddenError('You do not have permission to perform this operation');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function resolveScopedCompanyId(req: Request, requestedCompanyId?: string): string {
  const authCompanyId = req.context?.companyId ? String(req.context.companyId) : undefined;
  const isSuperAdmin = req.context?.roleName === 'Super Admin';

  if (!authCompanyId && !requestedCompanyId) {
    throw new UnauthorizedError('Company context is required');
  }
  if (requestedCompanyId && authCompanyId && requestedCompanyId !== authCompanyId && !isSuperAdmin) {
    throw new ForbiddenError('Cross-company data access is forbidden');
  }
  return requestedCompanyId ?? authCompanyId!;
}

export function getAllowedWarehouseIds(req: Request): string[] | null {
  if (!req.context || req.context.scopeType === 'company' || req.context.roleName === 'Super Admin') {
    return null;
  }
  return req.context.warehouseIds ?? [];
}

export function assertWarehouseAccess(req: Request, warehouseId: string): void {
  const allowed = getAllowedWarehouseIds(req);
  if (allowed === null) return;
  if (!allowed.includes(String(warehouseId))) {
    throw new ForbiddenError('Access to this warehouse is outside your assigned scope');
  }
}

export function assertCompanyAccess(req: Request, resourceCompanyId: unknown): void {
  if (req.context?.roleName === 'Super Admin') return;
  const authCompanyId = req.context?.companyId ? String(req.context.companyId) : undefined;
  if (!authCompanyId || String(resourceCompanyId) !== authCompanyId) {
    throw new ForbiddenError('Cross-company data access is forbidden');
  }
}
