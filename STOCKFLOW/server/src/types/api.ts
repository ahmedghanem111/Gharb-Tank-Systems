import type { Types } from 'mongoose';

export interface RequestContext {
  requestId: string;
  companyId?: Types.ObjectId | string;
  branchId?: Types.ObjectId | string;
  scopeType?: 'company' | 'branch' | 'warehouse';
  warehouseIds?: string[];
  userId?: string;
  userName?: string;
  roleId?: string;
  roleName?: string;
  permissions: string[];
  actorType: 'authenticated_user' | 'unauthenticated_dev_context' | 'system';
  ipAddress?: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
