import { Request } from 'express';
import { AuditLog } from '../models/AuditLog';

export async function recordAuditLog(params: {
  req: Request;
  action: string;
  entityType: string;
  entityId?: string;
  details?: string;
}): Promise<void> {
  try {
    await AuditLog.create({
      adminUser: params.req.admin?.userId,
      adminEmail: params.req.admin?.email || 'system',
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      details: params.details,
      ipAddress: params.req.ip,
    });
  } catch (err) {
    console.error('AuditLog write failed:', err);
  }
}
