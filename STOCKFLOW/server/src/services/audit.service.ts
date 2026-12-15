import type { ClientSession } from 'mongoose';
import { AuditLogModel } from '../models/AuditLog.model.js';
import type { RequestContext } from '../types/api.js';

export interface AuditActor {
  actorType: 'authenticated_user' | 'unauthenticated_dev_context' | 'system';
  userId?: string;
  label: string;
  ipAddress?: string;
}

export function buildAuditActor(context?: RequestContext): AuditActor {
  if (context?.userId) {
    return {
      actorType: 'authenticated_user',
      userId: context.userId,
      label: context.userName ?? context.userId,
      ipAddress: context.ipAddress,
    };
  }
  return {
    actorType: context?.actorType ?? 'unauthenticated_dev_context',
    label: 'unauthenticated_dev_context',
    ipAddress: context?.ipAddress,
  };
}

export async function recordAuditEvent(
  params: {
    companyId: string;
    actor: AuditActor;
    action: string;
    module: string;
    recordLabel: string;
    referenceNumber?: string;
    previousValues?: Record<string, unknown>;
    newValues?: Record<string, unknown>;
    outcome: 'success' | 'denied' | 'failed';
  },
  session?: ClientSession
) {
  const doc = {
    companyId: params.companyId,
    actorType: params.actor.actorType,
    userId: params.actor.userId,
    userName: params.actor.label,
    action: params.action,
    module: params.module,
    recordLabel: params.recordLabel,
    referenceNumber: params.referenceNumber,
    previousValues: params.previousValues,
    newValues: params.newValues,
    ipAddress: params.actor.ipAddress,
    outcome: params.outcome,
    timestamp: new Date(),
  };

  if (session) {
    const [created] = await AuditLogModel.create([doc], { session });
    return created;
  }
  return AuditLogModel.create(doc);
}
