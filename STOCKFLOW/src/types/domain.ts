// Domain models aligned with STOCKFLOW enterprise architecture

export type Locale = 'en' | 'ar';
export type CurrencyCode = 'USD' | 'SAR' | 'AED' | 'EGP' | 'EUR';

export type Permission =
  | 'dashboard.view'
  | 'products.view'
  | 'products.create'
  | 'products.edit'
  | 'products.archive'
  | 'categories.view'
  | 'categories.manage'
  | 'units.view'
  | 'units.manage'
  | 'warehouses.view'
  | 'warehouses.manage'
  | 'locations.manage'
  | 'inventory.view'
  | 'inventory.post'
  | 'inventory.reserve'
  | 'inventory.reverse'
  | 'movements.view'
  | 'po.view'
  | 'po.create'
  | 'po.approve'
  | 'receiving.view'
  | 'receiving.manage'
  | 'issues.view'
  | 'issues.manage'
  | 'issues.approve'
  | 'transfers.view'
  | 'transfers.create'
  | 'transfers.approve'
  | 'adjustments.view'
  | 'adjustments.create'
  | 'adjustments.approve'
  | 'stocktaking.view'
  | 'stocktaking.manage'
  | 'stocktaking.approve'
  | 'returns.view'
  | 'returns.manage'
  | 'suppliers.view'
  | 'suppliers.manage'
  | 'reports.view'
  | 'reports.export'
  | 'notifications.view'
  | 'org.manage'
  | 'users.manage'
  | 'audit.view'
  | 'settings.manage';

export type AccessScopeType = 'company' | 'branch' | 'warehouse';

export interface PermissionDef {
  id: string;
  key: Permission;
  label: string;
  labelAr: string;
  group: string;
}

export interface Company {
  id: string;
  code: string;
  name: string;
  nameAr: string;
  taxNumber?: string;
  email?: string;
  phone?: string;
  address?: string;
  defaultCurrency: CurrencyCode;
  status: 'active' | 'inactive';
}

export interface Branch {
  id: string;
  companyId: string;
  code: string;
  name: string;
  nameAr: string;
  city?: string;
  address?: string;
  managerName?: string;
  status: 'active' | 'inactive';
}

export interface Unit {
  id: string;
  companyId: string;
  code: string;
  name: string;
  nameAr: string;
  abbreviation: string;
  allowDecimal: boolean;
  status: 'active' | 'inactive';
}

export interface Role {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  permissions: Permission[];
  isSystem?: boolean;
}

export interface User {
  id: string;
  companyId?: string;
  branchId?: string;
  fullName: string;
  fullNameAr: string;
  email: string;
  roleId: string;
  roleName?: string;
  scopeType: AccessScopeType;
  scopedWarehouseIds: string[];
  status: 'active' | 'inactive' | 'suspended';
  avatarInitials: string;
  lastActiveAt: string;
}

export type TrackingType = 'none' | 'batch' | 'serial' | 'expiry';
export type ProductStatus = 'active' | 'draft' | 'archived';

export interface UnitConversion {
  unitName: string;
  unitNameAr: string;
  conversionFactor: number;
  barcode?: string;
}

export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  purchasePrice: number;
  sellingPrice: number;
  attributes: Record<string, string>;
}

export interface Category {
  id: string;
  name: string;
  nameAr: string;
  code: string;
  parentId: string | null;
  description: string;
  status: 'active' | 'inactive';
}

export interface Brand {
  id: string;
  name: string;
  nameAr: string;
  code: string;
  country: string;
  status: 'active' | 'inactive';
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  nameAr: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  taxId: string;
  leadTimeDays: number;
  onTimeRate: number;
  status: 'active' | 'inactive';
  notes: string;
}

export interface Product {
  id: string;
  name: string;
  nameAr: string;
  sku: string;
  barcode: string;
  categoryId: string;
  brandId: string;
  unitId?: string;
  description: string;
  imageUrl?: string;
  baseUnit: string;
  baseUnitAr: string;
  additionalUnits: UnitConversion[];
  purchasePrice: number;
  sellingPrice: number;
  minStockLevel: number;
  maxStockLevel: number;
  reorderPoint: number;
  preferredSupplierId: string;
  status: ProductStatus;
  trackingType: TrackingType;
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export type WarehouseStatus = 'active' | 'maintenance' | 'inactive';

export interface Warehouse {
  id: string;
  branchId?: string;
  code: string;
  name: string;
  nameAr: string;
  branchName: string;
  address: string;
  managerName: string;
  phone: string;
  email: string;
  status: WarehouseStatus;
  capacityUnits: number;
  description: string;
}

export type LocationLevel = 'zone' | 'rack' | 'shelf' | 'bin';
export type LocationType =
  | 'receiving'
  | 'bulk_storage'
  | 'picking'
  | 'cold_storage'
  | 'quarantine'
  | 'dispatch';

export interface WarehouseLocation {
  id: string;
  warehouseId: string;
  parentId: string | null;
  level: LocationLevel;
  code: string;
  fullPath: string;
  name: string;
  locationType: LocationType;
  capacityUnits: number;
  occupiedUnits: number;
  status: 'active' | 'blocked';
}

export type InventoryStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'overstock' | 'reserved';

export interface BatchRecord {
  id: string;
  batchNumber: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  productSku?: string;
  warehouseId: string;
  warehouseName?: string;
  locationId: string;
  locationPath?: string;
  productionDate?: string;
  expiryDate?: string;
  quantity: number;
  reservedQty?: number;
  status: 'available' | 'quarantine' | 'expiring_soon' | 'expired' | 'recalled';
}

export interface SerialRecord {
  id: string;
  serialNumber: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  productSku?: string;
  warehouseId: string;
  warehouseName?: string;
  locationId: string;
  locationPath?: string;
  status: 'available' | 'reserved' | 'issued' | 'transferred' | 'returned' | 'damaged' | 'dispatched' | 'defective';
  receivedAt: string;
}

export interface StockBalance {
  id: string;
  productId: string;
  warehouseId: string;
  locationId: string;
  onHandQty: number;
  reservedQty: number;
  availableQty?: number;
  incomingQty: number;
  outgoingQty: number;
  inTransitQty?: number;
  unitCost: number;
  lastCountedAt: string;
  updatedAt: string;
}

export interface StockReservation {
  id: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  productSku?: string;
  warehouseId: string;
  warehouseName?: string;
  locationId: string;
  locationPath?: string;
  referenceType: 'stock_issue' | 'stock_transfer' | 'sales_order' | 'manual_reservation';
  referenceNumber: string;
  reservedQty: number;
  releasedQty: number;
  remainingQty: number;
  status: 'active' | 'partially_released' | 'released';
  notes?: string;
  createdAt: string;
}

export type MovementType =
  | 'goods_receipt'
  | 'stock_issue'
  | 'transfer_out'
  | 'transfer_in'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'return_restock'
  | 'reversal';

export interface StockMovement {
  id: string;
  referenceNumber: string;
  type: MovementType;
  productId: string;
  warehouseId: string;
  locationId: string;
  quantityDelta: number;
  balanceBefore?: number;
  balanceAfter: number;
  unitCost: number;
  batchNumber?: string;
  performedBy: string;
  notes: string;
  postedAt: string;
}

export type POStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'sent'
  | 'partially_received'
  | 'received'
  | 'completed'
  | 'closed'
  | 'cancelled';

export interface PurchaseOrderLine {
  id?: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  sku?: string;
  orderedQty: number;
  receivedQty: number;
  unitPrice: number;
  taxRate: number;
  discountAmount: number;
  lineTotal: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName?: string;
  supplierNameAr?: string;
  warehouseId: string;
  warehouseName?: string;
  warehouseNameAr?: string;
  orderDate: string;
  expectedDeliveryDate: string;
  paymentTerms?: string;
  notes?: string;
  itemCount: number;
  items?: PurchaseOrderLine[];
  totalAmount: number;
  status: POStatus;
  createdBy: string;
}

export interface GoodsReceiptItem {
  id: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  sku?: string;
  locationId: string;
  locationPath?: string;
  receivedQty: number;
  acceptedQty: number;
  rejectedQty: number;
  damagedQty: number;
  unitCost: number;
  batchNumber?: string;
  expiryDate?: string;
  serialNumbers: string[];
  inspectionStatus: 'pending' | 'passed' | 'failed';
}

export interface GoodsReceipt {
  id: string;
  receiptNumber: string;
  purchaseOrderId?: string;
  poNumber?: string;
  supplierId?: string;
  supplierName?: string;
  warehouseId: string;
  warehouseName?: string;
  warehouseNameAr?: string;
  receivedDate: string;
  notes?: string;
  status: 'draft' | 'submitted' | 'under_inspection' | 'approved' | 'posted' | 'cancelled';
  items: GoodsReceiptItem[];
  postedAt?: string;
}

export interface StockIssueItem {
  id: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  sku?: string;
  locationId: string;
  locationPath?: string;
  requestedQty: number;
  allocatedQty: number;
  issuedQty: number;
  batchNumber?: string;
  serialNumbers: string[];
}

export interface StockIssue {
  id: string;
  issueNumber: string;
  warehouseId: string;
  warehouseName?: string;
  warehouseNameAr?: string;
  reason: string;
  recipient?: string;
  department?: string;
  costCenter?: string;
  externalReference?: string;
  notes?: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'picking' | 'ready_for_dispatch' | 'posted' | 'cancelled' | 'reversed';
  items: StockIssueItem[];
  postedAt?: string;
  createdAt: string;
}

export type TransferStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'picking'
  | 'dispatched'
  | 'in_transit'
  | 'partially_received'
  | 'received'
  | 'closed'
  | 'cancelled';

export interface StockTransferLine {
  id: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  sku?: string;
  sourceLocationId: string;
  sourceLocationPath?: string;
  destinationLocationId: string;
  destinationLocationPath?: string;
  requestedQty: number;
  dispatchedQty: number;
  receivedQty: number;
  inTransitQty: number;
  batchNumber?: string;
}

export interface StockTransfer {
  id: string;
  transferNumber: string;
  sourceWarehouseId: string;
  sourceWarehouseName?: string;
  sourceWarehouseNameAr?: string;
  destinationWarehouseId: string;
  destinationWarehouseName?: string;
  destinationWarehouseNameAr?: string;
  requestedBy: string;
  approvedBy?: string;
  itemCount: number;
  totalQty: number;
  inTransitQty: number;
  notes?: string;
  items?: StockTransferLine[];
  transferDate: string;
  expectedArrival: string;
  status: TransferStatus;
}

export interface StockAdjustmentItem {
  id: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  sku?: string;
  locationId: string;
  locationPath?: string;
  quantityDelta: number;
  batchNumber?: string;
}

export interface StockAdjustment {
  id: string;
  adjustmentNumber: string;
  warehouseId: string;
  warehouseName?: string;
  warehouseNameAr?: string;
  adjustmentType: 'increase' | 'decrease' | 'damage' | 'loss' | 'correction' | 'other';
  reason: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'posted' | 'cancelled';
  items: StockAdjustmentItem[];
  postedAt?: string;
  createdAt: string;
}

export interface StockCountItem {
  id: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  sku?: string;
  locationId: string;
  locationPath?: string;
  systemQty?: number;
  physicalQty?: number;
  varianceQty?: number;
  varianceReason?: string;
  recountRequested: boolean;
}

export interface StockCount {
  id: string;
  countNumber: string;
  countType: 'full' | 'cycle' | 'warehouse' | 'location' | 'product';
  warehouseId: string;
  warehouseName?: string;
  warehouseNameAr?: string;
  blindCounting: boolean;
  snapshotAt: string;
  notes?: string;
  status: 'draft' | 'in_progress' | 'submitted' | 'under_review' | 'recount' | 'approved' | 'posted' | 'cancelled';
  items: StockCountItem[];
  postedAt?: string;
  createdAt: string;
}

export interface ReturnItem {
  id: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  sku?: string;
  locationId: string;
  locationPath?: string;
  quantity: number;
  condition: 'good' | 'damaged' | 'quarantined' | 'under_inspection' | 'rejected';
  restockApproved: boolean;
  batchNumber?: string;
  notes?: string;
}

export interface ReturnDocument {
  id: string;
  returnNumber: string;
  returnType: 'customer_return' | 'supplier_return' | 'internal_return';
  warehouseId: string;
  warehouseName?: string;
  warehouseNameAr?: string;
  supplierId?: string;
  originalReference?: string;
  reason: string;
  notes?: string;
  status: 'draft' | 'submitted' | 'under_inspection' | 'approved' | 'rejected' | 'posted' | 'cancelled';
  items: ReturnItem[];
  postedAt?: string;
  createdAt: string;
}

export type NotificationCategory =
  | 'low_stock'
  | 'out_of_stock'
  | 'expiry'
  | 'approval'
  | 'purchase_order'
  | 'transfer'
  | 'discrepancy';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  titleAr: string;
  message: string;
  messageAr: string;
  actionLink: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  module: string;
  recordLabel: string;
  referenceNumber?: string;
  previousValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress: string;
  outcome: 'success' | 'denied' | 'failed';
  timestamp: string;
}

export interface SystemSettings {
  companyName: string;
  companyNameAr: string;
  currency: CurrencyCode;
  allowNegativeStock: boolean;
  autoReserveOnApproval: boolean;
  allowOverReceiving?: boolean;
  requirePoApproval?: boolean;
  requireAdjustmentApproval?: boolean;
  requireCountApproval?: boolean;
  defaultWarehouseId?: string | null;
  allocationStrategy: 'FIFO' | 'FEFO';
  expiryAlertDays: number;
  lowStockAlertEnabled: boolean;
}

export interface DashboardSummaryData {
  kpis: {
    totalProducts: number;
    activeProducts: number;
    warehouseCount: number;
    totalUnitsOnHand: number;
    totalReservedQty: number;
    totalAvailableQty: number;
    totalIncomingQty: number;
    totalOutgoingQty: number;
    totalInTransitQty: number;
    totalStockValue: number;
    lowStockCount: number;
    outOfStockCount: number;
    expiredBatchCount: number;
    expiringSoonCount: number;
    pendingApprovalsCount: number;
  };
  pendingDocuments: {
    purchaseOrderApprovals: number;
    openPurchaseOrders: number;
    pendingReceipts: number;
    stockIssueApprovals: number;
    transferApprovals: number;
    inTransitTransfers: number;
    adjustmentApprovals: number;
    openStockCounts: number;
    openReturns: number;
  };
  warehouseDistribution: Array<{
    warehouseId: string;
    code: string;
    name: string;
    nameAr: string;
    onHandQty: number;
    reservedQty: number;
    availableQty: number;
    inTransitQty: number;
    stockValue: number;
  }>;
  categoryDistribution: Array<{
    categoryId: string;
    name: string;
    nameAr: string;
    units: number;
    stockValue: number;
  }>;
  topMovingProducts: Array<{
    productId: string;
    sku: string;
    name: string;
    nameAr: string;
    movementCount: number;
    totalVolume: number;
    inboundQty: number;
    outboundQty: number;
  }>;
  movementTrend: Array<{
    date: string;
    inbound: number;
    outbound: number;
  }>;
  lowStockAlerts: Array<{
    productId: string;
    sku: string;
    name: string;
    nameAr: string;
    reorderPoint: number;
    onHandQty: number;
    availableQty: number;
  }>;
  expiringBatches: Array<Record<string, unknown>>;
  recentMovements: Array<Record<string, unknown>>;
}

export interface ReportData {
  reportType: string;
  columns: Array<{ key: string; label: string; labelAr: string }>;
  rows: Array<Record<string, unknown>>;
  summary: Record<string, unknown>;
}
