import type { Request, Response } from 'express';
import { resolveScopedCompanyId } from '../middleware/auth.js';
import * as notificationService from '../services/notification.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  const data = await notificationService.listNotifications(
    req.query as Record<string, unknown>,
    companyId,
    req.context?.userId
  );
  res.json({ success: true, data: data.items, unreadCount: data.unreadCount, meta: data.meta });
});

export const markRead = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const data = await notificationService.markNotificationRead(String(req.params.id), companyId);
  res.json({ success: true, data });
});

export const markAllRead = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(req);
  const data = await notificationService.markAllNotificationsRead(companyId, req.context?.userId);
  res.json({ success: true, data });
});
