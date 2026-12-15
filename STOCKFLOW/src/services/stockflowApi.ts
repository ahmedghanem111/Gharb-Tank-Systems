import { apiClient } from './apiClient';
import type {
  Branch,
  Company,
  DashboardSummaryData,
  GoodsReceipt,
  PermissionDef,
  PurchaseOrder,
  ReportData,
  ReturnDocument,
  Role,
  StockAdjustment,
  StockCount,
  StockIssue,
  StockReservation,
  StockTransfer,
  Unit,
  User,
} from '../types/domain';

export function refId(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    return String(obj.id ?? obj._id ?? '');
  }
  return '';
}

export function refObj(val: unknown): Record<string, unknown> | undefined {
  return val && typeof val === 'object' ? (val as Record<string, unknown>) : undefined;
}

export function newIdempotencyKey(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export const stockflowApi = {
  // Dashboard & Reports
  getDashboardSummary: (params?: {
    warehouseId?: string;
    categoryId?: string;
    dateFrom?: string;
    dateTo?: string;
  }) => apiClient.get<DashboardSummaryData>('/dashboard/summary', { params }),

  getReport: (
    type: string,
    params?: {
      warehouseId?: string;
      productId?: string;
      dateFrom?: string;
      dateTo?: string;
    }
  ) => apiClient.get<ReportData>(`/reports/${type}`, { params }),

  exportReport: (
    type: string,
    format: 'csv' | 'excel',
    lang: 'en' | 'ar',
    params?: { warehouseId?: string; dateFrom?: string; dateTo?: string }
  ) =>
    apiClient.downloadBlob(`/reports/${type}/export`, {
      ...params,
      format,
      lang,
    }),

  // Organization & Units
  listCompanies: () => apiClient.get<Company[]>('/companies', { params: { pageSize: 100 } }),
  createCompany: (body: Record<string, unknown>) => apiClient.post<Company>('/companies', body),
  updateCompany: (id: string, body: Record<string, unknown>) =>
    apiClient.patch<Company>(`/companies/${id}`, body),

  listBranches: () => apiClient.get<Branch[]>('/branches', { params: { pageSize: 100 } }),
  createBranch: (body: Record<string, unknown>) => apiClient.post<Branch>('/branches', body),
  updateBranch: (id: string, body: Record<string, unknown>) =>
    apiClient.patch<Branch>(`/branches/${id}`, body),

  listUnits: () => apiClient.get<Unit[]>('/units', { params: { pageSize: 100 } }),
  createUnit: (body: Record<string, unknown>) => apiClient.post<Unit>('/units', body),
  updateUnit: (id: string, body: Record<string, unknown>) =>
    apiClient.patch<Unit>(`/units/${id}`, body),

  // Tracking & Reservations
  updateBatchStatus: (id: string, status: string) =>
    apiClient.patch(`/batches/${id}/status`, { status }),

  listReservations: (params?: { warehouseId?: string; status?: string; pageSize?: number }) =>
    apiClient.get<StockReservation[]>('/inventory/reservations', {
      params: { pageSize: 100, ...params },
    }),
  createReservation: (body: Record<string, unknown>) =>
    apiClient.post('/inventory/reservations', {
      ...body,
      idempotencyKey: body.idempotencyKey || newIdempotencyKey('rsv'),
    }),
  releaseReservation: (id: string, quantity?: number, reason?: string) =>
    apiClient.post(`/inventory/reservations/${id}/release`, {
      quantity,
      reason,
      idempotencyKey: newIdempotencyKey('rel'),
    }),

  // Purchase Orders
  listPurchaseOrders: (params?: { status?: string; warehouseId?: string; search?: string }) =>
    apiClient.get<PurchaseOrder[]>('/purchase-orders', { params: { pageSize: 100, ...params } }),
  createPurchaseOrder: (body: Record<string, unknown>) =>
    apiClient.post<PurchaseOrder>('/purchase-orders', body),
  submitPurchaseOrder: (id: string) => apiClient.post(`/purchase-orders/${id}/submit`, {}),
  approvePurchaseOrder: (id: string) => apiClient.post(`/purchase-orders/${id}/approve`, {}),
  cancelPurchaseOrder: (id: string) => apiClient.post(`/purchase-orders/${id}/cancel`, {}),

  // Goods Receipts
  listGoodsReceipts: (params?: { status?: string; warehouseId?: string }) =>
    apiClient.get<GoodsReceipt[]>('/goods-receipts', { params: { pageSize: 100, ...params } }),
  createGoodsReceipt: (body: Record<string, unknown>) =>
    apiClient.post<GoodsReceipt>('/goods-receipts', body),
  inspectGoodsReceipt: (id: string, body: Record<string, unknown>) =>
    apiClient.post(`/goods-receipts/${id}/inspect`, body),
  postGoodsReceipt: (id: string) =>
    apiClient.post(`/goods-receipts/${id}/post`, { idempotencyKey: newIdempotencyKey('grn') }),
  cancelGoodsReceipt: (id: string) => apiClient.post(`/goods-receipts/${id}/cancel`, {}),

  // Stock Issues
  listStockIssues: (params?: { status?: string; warehouseId?: string }) =>
    apiClient.get<StockIssue[]>('/stock-issues', { params: { pageSize: 100, ...params } }),
  createStockIssue: (body: Record<string, unknown>) =>
    apiClient.post<StockIssue>('/stock-issues', body),
  submitStockIssue: (id: string) => apiClient.post(`/stock-issues/${id}/submit`, {}),
  approveStockIssue: (id: string) => apiClient.post(`/stock-issues/${id}/approve`, {}),
  postStockIssue: (id: string) =>
    apiClient.post(`/stock-issues/${id}/post`, { idempotencyKey: newIdempotencyKey('iss') }),
  cancelStockIssue: (id: string) => apiClient.post(`/stock-issues/${id}/cancel`, {}),
  reverseStockIssue: (id: string, reason: string) =>
    apiClient.post(`/stock-issues/${id}/reverse`, {
      reason,
      idempotencyKey: newIdempotencyKey('rev-iss'),
    }),

  // Stock Transfers
  listStockTransfers: (params?: { status?: string }) =>
    apiClient.get<StockTransfer[]>('/stock-transfers', { params: { pageSize: 100, ...params } }),
  createStockTransfer: (body: Record<string, unknown>) =>
    apiClient.post<StockTransfer>('/stock-transfers', body),
  approveStockTransfer: (id: string) => apiClient.post(`/stock-transfers/${id}/approve`, {}),
  dispatchStockTransfer: (id: string) =>
    apiClient.post(`/stock-transfers/${id}/dispatch`, {
      idempotencyKey: newIdempotencyKey('trf-disp'),
    }),
  receiveStockTransfer: (
    id: string,
    items?: Array<{ itemId: string; receiveQty: number; destinationLocationId?: string }>
  ) =>
    apiClient.post(`/stock-transfers/${id}/receive`, {
      idempotencyKey: newIdempotencyKey('trf-rec'),
      items,
    }),
  cancelStockTransfer: (id: string) => apiClient.post(`/stock-transfers/${id}/cancel`, {}),

  // Stock Adjustments
  listStockAdjustments: (params?: { status?: string; warehouseId?: string }) =>
    apiClient.get<StockAdjustment[]>('/stock-adjustments', { params: { pageSize: 100, ...params } }),
  createStockAdjustment: (body: Record<string, unknown>) =>
    apiClient.post<StockAdjustment>('/stock-adjustments', body),
  submitStockAdjustment: (id: string) => apiClient.post(`/stock-adjustments/${id}/submit`, {}),
  approveStockAdjustment: (id: string) => apiClient.post(`/stock-adjustments/${id}/approve`, {}),
  postStockAdjustment: (id: string) =>
    apiClient.post(`/stock-adjustments/${id}/post`, { idempotencyKey: newIdempotencyKey('adj') }),
  cancelStockAdjustment: (id: string) => apiClient.post(`/stock-adjustments/${id}/cancel`, {}),

  // Stock Counts
  listStockCounts: (params?: { status?: string; warehouseId?: string }) =>
    apiClient.get<StockCount[]>('/stock-counts', { params: { pageSize: 100, ...params } }),
  createStockCount: (body: Record<string, unknown>) =>
    apiClient.post<StockCount>('/stock-counts', body),
  recordPhysicalCounts: (
    id: string,
    counts: Array<{ itemId?: string; physicalQty: number; varianceReason?: string }>
  ) => apiClient.post(`/stock-counts/${id}/counts`, { counts }),
  submitStockCount: (id: string) => apiClient.post(`/stock-counts/${id}/submit`, {}),
  requestRecount: (id: string, itemIds?: string[], notes?: string) =>
    apiClient.post(`/stock-counts/${id}/recount`, { itemIds, notes }),
  reconcileStockCount: (id: string, notes?: string) =>
    apiClient.post(`/stock-counts/${id}/reconcile`, {
      idempotencyKey: newIdempotencyKey('cnt-rec'),
      notes,
    }),
  cancelStockCount: (id: string) => apiClient.post(`/stock-counts/${id}/cancel`, {}),

  // Returns
  listReturns: (params?: { status?: string; warehouseId?: string }) =>
    apiClient.get<ReturnDocument[]>('/returns', { params: { pageSize: 100, ...params } }),
  createReturn: (body: Record<string, unknown>) =>
    apiClient.post<ReturnDocument>('/returns', body),
  submitReturn: (id: string) => apiClient.post(`/returns/${id}/submit`, {}),
  inspectReturn: (
    id: string,
    items: Array<{
      itemId?: string;
      condition: 'good' | 'damaged' | 'quarantined' | 'under_inspection' | 'rejected';
      restockApproved: boolean;
      notes?: string;
    }>
  ) => apiClient.post(`/returns/${id}/inspect`, { items }),
  decideReturn: (id: string, decision: 'approved' | 'rejected', notes?: string) =>
    apiClient.post(`/returns/${id}/decide`, { decision, notes }),
  postReturn: (id: string) =>
    apiClient.post(`/returns/${id}/post`, { idempotencyKey: newIdempotencyKey('ret') }),
  cancelReturn: (id: string) => apiClient.post(`/returns/${id}/cancel`, {}),

  // Users, Roles, Permissions
  listUsers: () => apiClient.get<User[]>('/users', { params: { pageSize: 100 } }),
  createUser: (body: Record<string, unknown>) => apiClient.post<User>('/users', body),
  updateUser: (id: string, body: Record<string, unknown>) =>
    apiClient.patch<User>(`/users/${id}`, body),
  listRoles: () => apiClient.get<Role[]>('/roles'),
  createRole: (body: Record<string, unknown>) => apiClient.post<Role>('/roles', body),
  updateRole: (id: string, body: Record<string, unknown>) =>
    apiClient.patch<Role>(`/roles/${id}`, body),
  listPermissions: () => apiClient.get<PermissionDef[]>('/permissions'),
};
