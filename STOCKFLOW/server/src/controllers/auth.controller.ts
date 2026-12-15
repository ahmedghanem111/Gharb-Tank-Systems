import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { RoleModel } from '../models/Role.model.js';
import { UserModel } from '../models/User.model.js';
import { buildAuditActor } from '../services/audit.service.js';
import * as authService from '../services/auth.service.js';
import { UnauthorizedError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const REFRESH_COOKIE_NAME = 'stockflow_rt';

function setRefreshCookie(res: Response, token: string, expiresAt: Date) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: `${env.API_PREFIX}/auth`,
    expires: expiresAt,
  });
}

export const getStatus = asyncHandler(async (_req: Request, res: Response) => {
  const userCount = await UserModel.countDocuments();
  res.json({ success: true, data: { initialized: userCount > 0 } });
});

export const bootstrap = asyncHandler(async (req: Request, res: Response) => {
  const data = await authService.bootstrapInitialAdmin(req.body);
  res.status(201).json({ success: true, data });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.loginWithPassword({
    email: req.body.email,
    password: req.body.password,
    ipAddress: req.ip,
    userAgent: req.header('user-agent'),
  });

  setRefreshCookie(res, result.refreshToken, result.expiresAt);

  res.json({
    success: true,
    data: {
      accessToken: result.accessToken,
      expiresAt: result.expiresAt,
      user: result.user,
    },
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const rawToken =
    (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ||
    (req.body?.refreshToken as string | undefined);
  if (!rawToken) {
    throw new UnauthorizedError('Refresh token missing');
  }

  const rotated = await authService.rotateRefreshToken({
    refreshToken: rawToken,
    ipAddress: req.ip,
    userAgent: req.header('user-agent'),
  });

  setRefreshCookie(res, rotated.refreshToken, rotated.expiresAt);

  res.json({
    success: true,
    data: {
      accessToken: rotated.accessToken,
      expiresAt: rotated.expiresAt,
    },
  });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const rawToken =
    (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ||
    (req.body?.refreshToken as string | undefined);
  await authService.logoutSession(rawToken, buildAuditActor(req.context));
  res.clearCookie(REFRESH_COOKIE_NAME, { path: `${env.API_PREFIX}/auth` });
  res.json({ success: true, data: { loggedOut: true } });
});

export const logoutAll = asyncHandler(async (req: Request, res: Response) => {
  if (!req.context?.userId || !req.context.companyId) {
    throw new UnauthorizedError('Authentication required');
  }
  await authService.logoutAllSessions(
    req.context.userId,
    String(req.context.companyId),
    buildAuditActor(req.context)
  );
  res.clearCookie(REFRESH_COOKIE_NAME, { path: `${env.API_PREFIX}/auth` });
  res.json({ success: true, data: { loggedOutAll: true } });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  if (!req.context?.userId) throw new UnauthorizedError('Authentication required');
  const user = await UserModel.findById(req.context.userId).lean();
  if (!user) throw new UnauthorizedError('User not found');
  const role = await RoleModel.findById(user.roleId).lean();
  res.json({
    success: true,
    data: {
      id: String(user._id),
      companyId: String(user.companyId),
      branchId: user.branchId ? String(user.branchId) : undefined,
      fullName: user.fullName,
      fullNameAr: user.fullNameAr,
      email: user.email,
      scopeType: user.scopeType,
      scopedWarehouseIds: (req.context.warehouseIds ?? []).map(String),
      role: role
        ? {
            id: String(role._id),
            name: role.name,
            nameAr: role.nameAr,
            permissions: role.permissions,
          }
        : null,
    },
  });
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  if (!req.context?.userId) throw new UnauthorizedError('Authentication required');
  const data = await authService.requestPasswordChangeOtp({
    userId: req.context.userId,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
    actor: buildAuditActor(req.context),
  });
  res.json({ success: true, data });
});

export const verifyPasswordChange = asyncHandler(async (req: Request, res: Response) => {
  if (!req.context?.userId) throw new UnauthorizedError('Authentication required');
  await authService.verifyPasswordChangeOtp({
    userId: req.context.userId,
    otp: req.body.otp,
    actor: buildAuditActor(req.context),
  });
  res.clearCookie(REFRESH_COOKIE_NAME, { path: `${env.API_PREFIX}/auth` });
  res.json({ success: true, data: { changed: true } });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const data = await authService.requestPasswordReset(req.body.email);
  res.json({ success: true, data });
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.completePasswordReset(req.body.email, req.body.otp, req.body.newPassword);
  res.json({ success: true, data: { reset: true } });
});
