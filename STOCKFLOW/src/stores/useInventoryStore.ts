import { create } from 'zustand';
import { apiClient, USE_MOCK_FALLBACK } from '../services/apiClient';
import { refId, stockflowApi } from '../services/stockflowApi';
import {
  seedAuditLogs,
  seedBatches,
  seedBrands,
  seedCategories,
  seedLocations,
  seedMovements,
  seedNotifications,
  seedProducts,
  seedPurchaseOrders,
  seedSerials,
  seedSettings,
  seedStockBalances,
  seedSuppliers,
  seedTransfers,
  seedWarehouses,
} from '../services/mockSeed';
import { useUiStore } from './useUiStore';
import type {
  AppNotification,
  AuditLog,
  BatchRecord,
  Branch,
  Brand,
  Category,
  Company,
  InventoryStatus,
  Product,
  PurchaseOrder,
  SerialRecord,
  StockBalance,
  StockMovement,
  StockTransfer,
  Supplier,
  SystemSettings,
  Unit,
  Warehouse,
  WarehouseLocation,
} from '../types/domain';

export function computeAvailableQty(
  balance: Pick<StockBalance, 'onHandQty' | 'reservedQty'>
): number {
  return Math.max(0, balance.onHandQty - balance.reservedQty);
}

export function computeStockStatus(
  balance: Pick<StockBalance, 'onHandQty' | 'reservedQty'>,
  product?: Pick<Product, 'minStockLevel' | 'maxStockLevel' | 'reorderPoint'>
): InventoryStatus {
  const available = computeAvailableQty(balance);
  if (balance.onHandQty === 0) return 'out_of_stock';
  if (available === 0 && balance.reservedQty > 0) return 'reserved';
  if (product) {
    if (available <= product.reorderPoint || available <= product.minStockLevel) {
      return 'low_stock';
    }
    if (balance.onHandQty > product.maxStockLevel) {
      return 'overstock';
    }
  }
  return 'in_stock';
}

function normalizeProduct(raw: Record<string, unknown>): Product {
  return {
    id: String(raw.id ?? raw._id),
    name: String(raw.name ?? ''),
    nameAr: String(raw.nameAr ?? raw.name ?? ''),
    sku: String(raw.sku ?? ''),
    barcode: String(raw.barcode ?? ''),
    categoryId: refId(raw.categoryId),
    brandId: refId(raw.brandId),
    unitId: refId(raw.unitId) || undefined,
    description: String(raw.description ?? ''),
    imageUrl: raw.imageUrl ? String(raw.imageUrl) : undefined,
    baseUnit: String(raw.baseUnit ?? 'Piece'),
    baseUnitAr: String(raw.baseUnitAr ?? 'قطعة'),
    additionalUnits: Array.isArray(raw.additionalUnits) ? raw.additionalUnits : [],
    purchasePrice: Number(raw.purchasePrice ?? 0),
    sellingPrice: Number(raw.sellingPrice ?? 0),
    minStockLevel: Number(raw.minStockLevel ?? 0),
    maxStockLevel: Number(raw.maxStockLevel ?? 100),
    reorderPoint: Number(raw.reorderPoint ?? 0),
    preferredSupplierId: refId(raw.preferredSupplierId),
    status: (raw.status as Product['status']) ?? 'active',
    trackingType: (raw.trackingType as Product['trackingType']) ?? 'none',
    variants: Array.isArray(raw.variants) ? raw.variants : [],
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
    updatedAt: String(raw.updatedAt ?? new Date().toISOString()),
  };
}

function normalizeBalance(raw: Record<string, unknown>): StockBalance {
  return {
    id: String(raw.id ?? raw._id),
    productId: refId(raw.productId),
    warehouseId: refId(raw.warehouseId),
    locationId: refId(raw.locationId),
    onHandQty: Number(raw.onHandQty ?? 0),
    reservedQty: Number(raw.reservedQty ?? 0),
    availableQty: raw.availableQty !== undefined ? Number(raw.availableQty) : undefined,
    incomingQty: Number(raw.incomingQty ?? 0),
    outgoingQty: Number(raw.outgoingQty ?? 0),
    inTransitQty: Number(raw.inTransitQty ?? 0),
    unitCost: Number(raw.unitCost ?? 0),
    lastCountedAt: String(raw.lastCountedAt ?? raw.updatedAt ?? new Date().toISOString()),
    updatedAt: String(raw.updatedAt ?? new Date().toISOString()),
  };
}

function normalizeMovement(raw: Record<string, unknown>): StockMovement {
  const actorObj =
    raw.actorContext && typeof raw.actorContext === 'object'
      ? (raw.actorContext as Record<string, unknown>)
      : null;
  return {
    id: String(raw.id ?? raw._id),
    referenceNumber: String(raw.referenceNumber ?? ''),
    type: raw.type as StockMovement['type'],
    productId: refId(raw.productId),
    warehouseId: refId(raw.warehouseId),
    locationId: refId(raw.locationId),
    quantityDelta: Number(raw.quantityDelta ?? 0),
    balanceBefore: raw.balanceBefore !== undefined ? Number(raw.balanceBefore) : undefined,
    balanceAfter: Number(raw.balanceAfter ?? 0),
    unitCost: Number(raw.unitCost ?? 0),
    batchNumber: raw.batchNumber ? String(raw.batchNumber) : undefined,
    performedBy: String(actorObj?.label ?? raw.performedBy ?? 'System'),
    notes: String(raw.notes ?? ''),
    postedAt: String(raw.postedAt ?? raw.createdAt ?? new Date().toISOString()),
  };
}

function normalizeBatch(raw: Record<string, unknown>): BatchRecord {
  const p = raw.productId && typeof raw.productId === 'object' ? (raw.productId as Record<string, unknown>) : null;
  const w = raw.warehouseId && typeof raw.warehouseId === 'object' ? (raw.warehouseId as Record<string, unknown>) : null;
  const l = raw.locationId && typeof raw.locationId === 'object' ? (raw.locationId as Record<string, unknown>) : null;
  return {
    id: String(raw.id ?? raw._id),
    batchNumber: String(raw.batchNumber ?? ''),
    productId: refId(raw.productId),
    productName: p ? String(p.name ?? '') : undefined,
    productNameAr: p ? String(p.nameAr ?? '') : undefined,
    productSku: p ? String(p.sku ?? '') : undefined,
    warehouseId: refId(raw.warehouseId),
    warehouseName: w ? String(w.name ?? w.code ?? '') : undefined,
    locationId: refId(raw.locationId),
    locationPath: l ? String(l.fullPath ?? l.code ?? '') : undefined,
    productionDate: raw.productionDate ? String(raw.productionDate) : undefined,
    expiryDate: raw.expiryDate ? String(raw.expiryDate) : undefined,
    quantity: Number(raw.quantity ?? 0),
    reservedQty: Number(raw.reservedQty ?? 0),
    status: (raw.status as BatchRecord['status']) ?? 'available',
  };
}

function normalizeSerial(raw: Record<string, unknown>): SerialRecord {
  const p = raw.productId && typeof raw.productId === 'object' ? (raw.productId as Record<string, unknown>) : null;
  const w = raw.warehouseId && typeof raw.warehouseId === 'object' ? (raw.warehouseId as Record<string, unknown>) : null;
  const l = raw.locationId && typeof raw.locationId === 'object' ? (raw.locationId as Record<string, unknown>) : null;
  return {
    id: String(raw.id ?? raw._id),
    serialNumber: String(raw.serialNumber ?? ''),
    productId: refId(raw.productId),
    productName: p ? String(p.name ?? '') : undefined,
    productNameAr: p ? String(p.nameAr ?? '') : undefined,
    productSku: p ? String(p.sku ?? '') : undefined,
    warehouseId: refId(raw.warehouseId),
    warehouseName: w ? String(w.name ?? w.code ?? '') : undefined,
    locationId: refId(raw.locationId),
    locationPath: l ? String(l.fullPath ?? l.code ?? '') : undefined,
    status: (raw.status as SerialRecord['status']) ?? 'available',
    receivedAt: String(raw.receivedAt ?? raw.createdAt ?? new Date().toISOString()),
  };
}

function normalizeAudit(raw: Record<string, unknown>): AuditLog {
  return {
    id: String(raw.id ?? raw._id),
    userId: refId(raw.userId),
    userName: String(raw.userName ?? 'System'),
    action: String(raw.action ?? ''),
    module: String(raw.module ?? ''),
    recordLabel: String(raw.recordLabel ?? ''),
    referenceNumber: raw.referenceNumber ? String(raw.referenceNumber) : undefined,
    previousValues: (raw.previousValues as Record<string, unknown> | undefined) ?? undefined,
    newValues: (raw.newValues as Record<string, unknown> | undefined) ?? undefined,
    ipAddress: String(raw.ipAddress ?? '-'),
    outcome: (raw.outcome as AuditLog['outcome']) ?? 'success',
    timestamp: String(raw.timestamp ?? raw.createdAt ?? new Date().toISOString()),
  };
}

function isOnlineApi(): boolean {
  return Boolean(apiClient.getAuthToken());
}

function notifyApiError(err: unknown, fallbackTitle: string) {
  const msg = err instanceof Error ? err.message : fallbackTitle;
  useUiStore.getState().addToast({ type: 'error', title: fallbackTitle, description: msg });
}

interface InventoryState {
  dataSource: 'mock' | 'api';
  isLoading: boolean;
  error: string | null;
  companies: Company[];
  branches: Branch[];
  units: Unit[];
  products: Product[];
  categories: Category[];
  brands: Brand[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
  locations: WarehouseLocation[];
  stockBalances: StockBalance[];
  batches: BatchRecord[];
  serials: SerialRecord[];
  movements: StockMovement[];
  purchaseOrders: PurchaseOrder[];
  transfers: StockTransfer[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  settings: SystemSettings;

  hydrateFromApi: (companyId?: string) => Promise<void>;
  refreshInventoryAndMovements: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  refreshAuditLogs: () => Promise<void>;
  clearError: () => void;

  // Product actions
  createProduct: (input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, actorName: string) => Product;
  updateProduct: (id: string, patch: Partial<Product>, actorName: string) => void;
  archiveProducts: (ids: string[], actorName: string) => void;
  restoreProduct: (id: string, actorName: string) => void;

  // Category & Brand actions
  createCategory: (input: Omit<Category, 'id'>, actorName: string) => Category;
  updateCategory: (id: string, patch: Partial<Category>, actorName: string) => void;
  createBrand: (input: Omit<Brand, 'id'>, actorName: string) => Brand;
  updateBrand: (id: string, patch: Partial<Brand>, actorName: string) => void;

  // Supplier actions
  createSupplier: (input: Omit<Supplier, 'id'>) => Promise<Supplier>;
  updateSupplier: (id: string, patch: Partial<Supplier>) => Promise<void>;

  // Warehouse & Location actions
  createWarehouse: (input: Omit<Warehouse, 'id'>, actorName: string) => Warehouse;
  updateWarehouse: (id: string, patch: Partial<Warehouse>, actorName: string) => void;
  createLocation: (
    input: Omit<WarehouseLocation, 'id' | 'fullPath' | 'occupiedUnits'>,
    actorName: string
  ) => WarehouseLocation;
  updateLocation: (id: string, patch: Partial<WarehouseLocation>, actorName: string) => void;
  assignProductToLocation: (
    productId: string,
    warehouseId: string,
    locationId: string,
    actorName: string
  ) => void;

  // Notifications & Settings
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (patch: Partial<SystemSettings>, actorName: string) => void;
  appendAuditLog: (entry: Omit<AuditLog, 'id' | 'timestamp'>) => void;
}

const makeAudit = (entry: Omit<AuditLog, 'id' | 'timestamp'>): AuditLog => ({
  ...entry,
  id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  timestamp: new Date().toISOString(),
});

export const useInventoryStore = create<InventoryState>((set, get) => ({
  dataSource: USE_MOCK_FALLBACK ? 'mock' : 'api',
  isLoading: false,
  error: null,
  companies: [],
  branches: [],
  units: [],
  products: USE_MOCK_FALLBACK ? seedProducts : [],
  categories: USE_MOCK_FALLBACK ? seedCategories : [],
  brands: USE_MOCK_FALLBACK ? seedBrands : [],
  suppliers: USE_MOCK_FALLBACK ? seedSuppliers : [],
  warehouses: USE_MOCK_FALLBACK ? seedWarehouses : [],
  locations: USE_MOCK_FALLBACK ? seedLocations : [],
  stockBalances: USE_MOCK_FALLBACK ? seedStockBalances : [],
  batches: USE_MOCK_FALLBACK ? seedBatches : [],
  serials: USE_MOCK_FALLBACK ? seedSerials : [],
  movements: USE_MOCK_FALLBACK ? seedMovements : [],
  purchaseOrders: USE_MOCK_FALLBACK ? seedPurchaseOrders : [],
  transfers: USE_MOCK_FALLBACK ? seedTransfers : [],
  notifications: USE_MOCK_FALLBACK ? seedNotifications : [],
  auditLogs: USE_MOCK_FALLBACK ? seedAuditLogs : [],
  settings: seedSettings,

  clearError: () => set({ error: null }),

  hydrateFromApi: async (companyId) => {
    set({ isLoading: true, error: null });
    if (companyId) apiClient.setCompanyId(companyId);
    try {
      const results = await Promise.allSettled([
        apiClient.get<Record<string, unknown>[]>('/products', { params: { pageSize: 100 } }),
        apiClient.get<Category[]>('/categories', { params: { pageSize: 100 } }),
        apiClient.get<Brand[]>('/brands', { params: { pageSize: 100 } }),
        apiClient.get<Warehouse[]>('/warehouses', { params: { pageSize: 100 } }),
        apiClient.get<WarehouseLocation[]>('/locations', { params: { pageSize: 100 } }),
        apiClient.get<Supplier[]>('/suppliers', { params: { pageSize: 100 } }),
        apiClient.get<Record<string, unknown>[]>('/inventory/balances', { params: { pageSize: 100 } }),
        apiClient.get<Record<string, unknown>[]>('/stock-movements', { params: { pageSize: 100 } }),
        apiClient.get<Record<string, unknown>[]>('/batches', { params: { pageSize: 100 } }),
        apiClient.get<Record<string, unknown>[]>('/serials', { params: { pageSize: 100 } }),
        apiClient.get<AppNotification[]>('/notifications', { params: { pageSize: 50 } }),
        apiClient.get<Record<string, unknown>[]>('/audit-logs', { params: { pageSize: 100 } }),
        apiClient.get<SystemSettings>('/settings'),
        stockflowApi.listCompanies(),
        stockflowApi.listBranches(),
        stockflowApi.listUnits(),
        stockflowApi.listPurchaseOrders(),
        stockflowApi.listStockTransfers(),
      ]);

      const pick = <T>(idx: number, fallback: T): T =>
        results[idx].status === 'fulfilled'
          ? (results[idx] as unknown as PromiseFulfilledResult<{ data: T }>).value.data
          : fallback;

      const products = pick<Record<string, unknown>[]>(0, []).map(normalizeProduct);
      const categories = pick<Category[]>(1, []);
      const brands = pick<Brand[]>(2, []);
      const warehouses = pick<Warehouse[]>(3, []);
      const locations = pick<WarehouseLocation[]>(4, []);
      const suppliers = pick<Supplier[]>(5, []);
      const stockBalances = pick<Record<string, unknown>[]>(6, []).map(normalizeBalance);
      const movements = pick<Record<string, unknown>[]>(7, []).map(normalizeMovement);
      const batches = pick<Record<string, unknown>[]>(8, []).map(normalizeBatch);
      const serials = pick<Record<string, unknown>[]>(9, []).map(normalizeSerial);
      const notifications = pick<AppNotification[]>(10, []);
      const auditLogs = pick<Record<string, unknown>[]>(11, []).map(normalizeAudit);
      const settings = pick<SystemSettings>(12, get().settings);
      const companies = pick<Company[]>(13, []);
      const branches = pick<Branch[]>(14, []);
      const units = pick<Unit[]>(15, []);
      const purchaseOrders = pick<PurchaseOrder[]>(16, []);
      const transfers = pick<StockTransfer[]>(17, []);

      set({
        dataSource: 'api',
        isLoading: false,
        companies,
        branches,
        units,
        products,
        categories: categories.map((c) => ({ ...c, parentId: c.parentId ? refId(c.parentId) : null })),
        brands,
        warehouses,
        locations: locations.map((l) => ({
          ...l,
          warehouseId: refId(l.warehouseId),
          parentId: l.parentId ? refId(l.parentId) : null,
        })),
        suppliers,
        stockBalances,
        movements,
        batches,
        serials,
        notifications,
        auditLogs,
        settings,
        purchaseOrders,
        transfers,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach backend API';
      if (USE_MOCK_FALLBACK) {
        set({ dataSource: 'mock', isLoading: false, error: null });
      } else {
        set({ isLoading: false, error: message });
      }
    }
  },

  refreshInventoryAndMovements: async () => {
    if (!isOnlineApi()) return;
    const [balRes, movRes, batchRes, serRes, notifRes] = await Promise.allSettled([
      apiClient.get<Record<string, unknown>[]>('/inventory/balances', { params: { pageSize: 100 } }),
      apiClient.get<Record<string, unknown>[]>('/stock-movements', { params: { pageSize: 100 } }),
      apiClient.get<Record<string, unknown>[]>('/batches', { params: { pageSize: 100 } }),
      apiClient.get<Record<string, unknown>[]>('/serials', { params: { pageSize: 100 } }),
      apiClient.get<AppNotification[]>('/notifications', { params: { pageSize: 50 } }),
    ]);
    set((s) => ({
      stockBalances:
        balRes.status === 'fulfilled' ? balRes.value.data.map(normalizeBalance) : s.stockBalances,
      movements:
        movRes.status === 'fulfilled' ? movRes.value.data.map(normalizeMovement) : s.movements,
      batches:
        batchRes.status === 'fulfilled' ? batchRes.value.data.map(normalizeBatch) : s.batches,
      serials:
        serRes.status === 'fulfilled' ? serRes.value.data.map(normalizeSerial) : s.serials,
      notifications:
        notifRes.status === 'fulfilled' ? notifRes.value.data : s.notifications,
    }));
  },

  refreshNotifications: async () => {
    if (!isOnlineApi()) return;
    const res = await apiClient.get<AppNotification[]>('/notifications', {
      params: { pageSize: 50 },
    });
    set({ notifications: res.data });
  },

  refreshAuditLogs: async () => {
    if (!isOnlineApi()) return;
    const res = await apiClient.get<Record<string, unknown>[]>('/audit-logs', {
      params: { pageSize: 100 },
    });
    set({ auditLogs: res.data.map(normalizeAudit) });
  },

  createProduct: (input, actorName) => {
    const now = new Date().toISOString();
    const tempId = `prd-${Date.now()}`;
    const optimistic: Product = { ...input, id: tempId, createdAt: now, updatedAt: now };

    set((s) => ({ products: [optimistic, ...s.products] }));

    if (isOnlineApi()) {
      apiClient
        .post<Record<string, unknown>>('/products', input)
        .then((res) => {
          const saved = normalizeProduct(res.data);
          set((s) => ({
            products: s.products.map((p) => (p.id === tempId ? saved : p)),
          }));
        })
        .catch((err) => {
          set((s) => ({ products: s.products.filter((p) => p.id !== tempId) }));
          notifyApiError(err, 'Failed to create product');
        });
    } else {
      set((s) => ({
        auditLogs: [
          makeAudit({
            userId: 'current',
            userName: actorName,
            action: 'CREATE_PRODUCT',
            module: 'Products',
            recordLabel: `${optimistic.sku} — ${optimistic.name}`,
            ipAddress: '-',
            outcome: 'success',
          }),
          ...s.auditLogs,
        ],
      }));
    }
    return optimistic;
  },

  updateProduct: (id, patch, actorName) => {
    const existing = get().products.find((p) => p.id === id);
    if (!existing) return;
    const updated: Product = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    set((s) => ({ products: s.products.map((p) => (p.id === id ? updated : p)) }));

    if (isOnlineApi()) {
      apiClient
        .patch<Record<string, unknown>>(`/products/${id}`, patch)
        .then((res) => {
          const saved = normalizeProduct(res.data);
          set((s) => ({ products: s.products.map((p) => (p.id === id ? saved : p)) }));
        })
        .catch((err) => {
          set((s) => ({ products: s.products.map((p) => (p.id === id ? existing : p)) }));
          notifyApiError(err, 'Failed to update product');
        });
    } else {
      set((s) => ({
        auditLogs: [
          makeAudit({
            userId: 'current',
            userName: actorName,
            action: 'UPDATE_PRODUCT',
            module: 'Products',
            recordLabel: `${updated.sku} — ${updated.name}`,
            ipAddress: '-',
            outcome: 'success',
          }),
          ...s.auditLogs,
        ],
      }));
    }
  },

  archiveProducts: (ids, actorName) => {
    const prev = get().products;
    set((s) => ({
      products: s.products.map((p) =>
        ids.includes(p.id) ? { ...p, status: 'archived', updatedAt: new Date().toISOString() } : p
      ),
    }));

    if (isOnlineApi()) {
      Promise.all(ids.map((id) => apiClient.post(`/products/${id}/archive`, {}))).catch((err) => {
        set({ products: prev });
        notifyApiError(err, 'Failed to archive products');
      });
    } else {
      set((s) => ({
        auditLogs: [
          makeAudit({
            userId: 'current',
            userName: actorName,
            action: 'ARCHIVE_PRODUCTS',
            module: 'Products',
            recordLabel: `${ids.length} product(s)`,
            ipAddress: '-',
            outcome: 'success',
          }),
          ...s.auditLogs,
        ],
      }));
    }
  },

  restoreProduct: (id, _actorName) => {
    const existing = get().products.find((p) => p.id === id);
    if (!existing) return;
    set((s) => ({
      products: s.products.map((p) =>
        p.id === id ? { ...p, status: 'active', updatedAt: new Date().toISOString() } : p
      ),
    }));
    if (isOnlineApi()) {
      apiClient.patch(`/products/${id}`, { status: 'active' }).catch((err) => {
        set((s) => ({ products: s.products.map((p) => (p.id === id ? existing : p)) }));
        notifyApiError(err, 'Failed to restore product');
      });
    }
  },

  createCategory: (input) => {
    const tempId = `cat-${Date.now()}`;
    const optimistic: Category = { ...input, id: tempId };
    set((s) => ({ categories: [...s.categories, optimistic] }));

    if (isOnlineApi()) {
      apiClient
        .post<Category>('/categories', input)
        .then((res) => {
          const saved = { ...res.data, parentId: res.data.parentId ? refId(res.data.parentId) : null };
          set((s) => ({
            categories: s.categories.map((c) => (c.id === tempId ? saved : c)),
          }));
        })
        .catch((err) => {
          set((s) => ({ categories: s.categories.filter((c) => c.id !== tempId) }));
          notifyApiError(err, 'Failed to create category');
        });
    }
    return optimistic;
  },

  updateCategory: (id, patch) => {
    const existing = get().categories.find((c) => c.id === id);
    if (!existing) return;
    set((s) => ({
      categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
    if (isOnlineApi()) {
      apiClient.patch(`/categories/${id}`, patch).catch((err) => {
        set((s) => ({ categories: s.categories.map((c) => (c.id === id ? existing : c)) }));
        notifyApiError(err, 'Failed to update category');
      });
    }
  },

  createBrand: (input) => {
    const tempId = `brd-${Date.now()}`;
    const optimistic: Brand = { ...input, id: tempId };
    set((s) => ({ brands: [...s.brands, optimistic] }));
    if (isOnlineApi()) {
      apiClient
        .post<Brand>('/brands', input)
        .then((res) => {
          set((s) => ({ brands: s.brands.map((b) => (b.id === tempId ? res.data : b)) }));
        })
        .catch((err) => {
          set((s) => ({ brands: s.brands.filter((b) => b.id !== tempId) }));
          notifyApiError(err, 'Failed to create brand');
        });
    }
    return optimistic;
  },

  updateBrand: (id, patch) => {
    const existing = get().brands.find((b) => b.id === id);
    if (!existing) return;
    set((s) => ({ brands: s.brands.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
    if (isOnlineApi()) {
      apiClient.patch(`/brands/${id}`, patch).catch((err) => {
        set((s) => ({ brands: s.brands.map((b) => (b.id === id ? existing : b)) }));
        notifyApiError(err, 'Failed to update brand');
      });
    }
  },

  createSupplier: async (input) => {
    if (isOnlineApi()) {
      const res = await apiClient.post<Supplier>('/suppliers', input);
      set((s) => ({ suppliers: [res.data, ...s.suppliers] }));
      return res.data;
    }
    const created: Supplier = { ...input, id: `sup-${Date.now()}` };
    set((s) => ({ suppliers: [created, ...s.suppliers] }));
    return created;
  },

  updateSupplier: async (id, patch) => {
    if (isOnlineApi()) {
      const res = await apiClient.patch<Supplier>(`/suppliers/${id}`, patch);
      set((s) => ({ suppliers: s.suppliers.map((sup) => (sup.id === id ? res.data : sup)) }));
      return;
    }
    set((s) => ({
      suppliers: s.suppliers.map((sup) => (sup.id === id ? { ...sup, ...patch } : sup)),
    }));
  },

  createWarehouse: (input) => {
    const tempId = `wh-${Date.now()}`;
    const optimistic: Warehouse = { ...input, id: tempId };
    set((s) => ({ warehouses: [...s.warehouses, optimistic] }));
    if (isOnlineApi()) {
      apiClient
        .post<Warehouse>('/warehouses', input)
        .then((res) => {
          set((s) => ({
            warehouses: s.warehouses.map((w) => (w.id === tempId ? res.data : w)),
          }));
        })
        .catch((err) => {
          set((s) => ({ warehouses: s.warehouses.filter((w) => w.id !== tempId) }));
          notifyApiError(err, 'Failed to create warehouse');
        });
    }
    return optimistic;
  },

  updateWarehouse: (id, patch) => {
    const existing = get().warehouses.find((w) => w.id === id);
    if (!existing) return;
    set((s) => ({
      warehouses: s.warehouses.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
    if (isOnlineApi()) {
      apiClient.patch(`/warehouses/${id}`, patch).catch((err) => {
        set((s) => ({
          warehouses: s.warehouses.map((w) => (w.id === id ? existing : w)),
        }));
        notifyApiError(err, 'Failed to update warehouse');
      });
    }
  },

  createLocation: (input) => {
    const parent = input.parentId ? get().locations.find((l) => l.id === input.parentId) : undefined;
    const fullPath = parent ? `${parent.fullPath} / ${input.code}` : input.code;
    const tempId = `loc-${Date.now()}`;
    const optimistic: WarehouseLocation = { ...input, id: tempId, fullPath, occupiedUnits: 0 };
    set((s) => ({ locations: [...s.locations, optimistic] }));
    if (isOnlineApi()) {
      apiClient
        .post<WarehouseLocation>('/locations', input)
        .then((res) => {
          const saved = {
            ...res.data,
            warehouseId: refId(res.data.warehouseId),
            parentId: res.data.parentId ? refId(res.data.parentId) : null,
          };
          set((s) => ({ locations: s.locations.map((l) => (l.id === tempId ? saved : l)) }));
        })
        .catch((err) => {
          set((s) => ({ locations: s.locations.filter((l) => l.id !== tempId) }));
          notifyApiError(err, 'Failed to create location');
        });
    }
    return optimistic;
  },

  updateLocation: (id, patch) => {
    const existing = get().locations.find((l) => l.id === id);
    if (!existing) return;
    set((s) => ({
      locations: s.locations.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
    if (isOnlineApi()) {
      apiClient.patch(`/locations/${id}`, patch).catch((err) => {
        set((s) => ({ locations: s.locations.map((l) => (l.id === id ? existing : l)) }));
        notifyApiError(err, 'Failed to update location');
      });
    }
  },

  assignProductToLocation: (productId, warehouseId, locationId) => {
    const exists = get().stockBalances.some(
      (b) => b.productId === productId && b.warehouseId === warehouseId && b.locationId === locationId
    );
    if (exists) return;
    const product = get().products.find((p) => p.id === productId);
    const now = new Date().toISOString();
    const newBalance: StockBalance = {
      id: `sb-${Date.now()}`,
      productId,
      warehouseId,
      locationId,
      onHandQty: 0,
      reservedQty: 0,
      incomingQty: 0,
      outgoingQty: 0,
      unitCost: product?.purchasePrice ?? 0,
      lastCountedAt: now,
      updatedAt: now,
    };
    set((s) => ({ stockBalances: [newBalance, ...s.stockBalances] }));
  },

  markNotificationRead: (id) => {
    set((s) => ({
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    }));
    if (isOnlineApi()) {
      apiClient.post(`/notifications/${id}/read`, {}).catch(() => undefined);
    }
  },

  markAllNotificationsRead: () => {
    set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, isRead: true })) }));
    if (isOnlineApi()) {
      apiClient.post('/notifications/read-all', {}).catch(() => undefined);
    }
  },

  updateSettings: (patch) => {
    const prev = get().settings;
    const next = { ...prev, ...patch };
    set({ settings: next });
    if (isOnlineApi()) {
      apiClient
        .put<SystemSettings>('/settings', next)
        .then((res) => set({ settings: res.data }))
        .catch((err) => {
          set({ settings: prev });
          notifyApiError(err, 'Failed to save settings');
        });
    }
  },

  appendAuditLog: (entry) => {
    set((s) => ({ auditLogs: [makeAudit(entry), ...s.auditLogs] }));
  },
}));
