import type { FilterQuery } from 'mongoose';
import { StockBalanceModel, type IStockBalance } from '../models/StockBalance.model.js';
import { StockMovementModel, type IStockMovement } from '../models/StockMovement.model.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';

export type DerivedStockStatus =
  | 'in_stock'
  | 'low_stock'
  | 'out_of_stock'
  | 'overstock'
  | 'reserved';

export function deriveStockStatus(
  balance: Pick<IStockBalance, 'onHandQty' | 'reservedQty'>,
  thresholds?: { minStockLevel?: number; maxStockLevel?: number; reorderPoint?: number }
): DerivedStockStatus {
  const available = Math.max(0, balance.onHandQty - balance.reservedQty);
  if (balance.onHandQty === 0) return 'out_of_stock';
  if (available === 0 && balance.reservedQty > 0) return 'reserved';
  if (thresholds) {
    if (
      (thresholds.reorderPoint !== undefined && available <= thresholds.reorderPoint) ||
      (thresholds.minStockLevel !== undefined && available <= thresholds.minStockLevel)
    ) {
      return 'low_stock';
    }
    if (thresholds.maxStockLevel !== undefined && balance.onHandQty > thresholds.maxStockLevel) {
      return 'overstock';
    }
  }
  return 'in_stock';
}

export async function listInventoryBalances(
  query: Record<string, unknown>,
  scopedCompanyId?: string,
  allowedWarehouseIds: string[] | null = null
) {
  const { page, pageSize, skip, sort } = parseListQuery(
    query,
    ['onHandQty', 'reservedQty', 'availableQty', 'updatedAt', 'createdAt'],
    'updatedAt'
  );

  const filter: FilterQuery<IStockBalance> = {};
  const companyId = scopedCompanyId ?? (query.companyId as string | undefined);
  if (companyId) filter.companyId = companyId;
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.locationId) filter.locationId = query.locationId;
  if (query.productId) filter.productId = query.productId;

  const [rawItems, total] = await Promise.all([
    StockBalanceModel.find(filter)
      .populate('productId', 'name nameAr sku baseUnit baseUnitAr minStockLevel maxStockLevel reorderPoint')
      .populate('warehouseId', 'code name nameAr')
      .populate('locationId', 'code fullPath name locationType')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    StockBalanceModel.countDocuments(filter),
  ]);

  const items = rawItems.map((item) => {
    const prod = item.productId as unknown as
      | { minStockLevel?: number; maxStockLevel?: number; reorderPoint?: number }
      | undefined;
    const availableQty = Math.max(0, item.onHandQty - item.reservedQty);
    return {
      ...item,
      availableQty,
      stockStatus: deriveStockStatus(item, prod),
    };
  });

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function listStockMovements(
  query: Record<string, unknown>,
  scopedCompanyId?: string,
  allowedWarehouseIds: string[] | null = null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['postedAt', 'createdAt', 'referenceNumber', 'quantityDelta'],
    'postedAt'
  );

  const filter: FilterQuery<IStockMovement> = {};
  const companyId = scopedCompanyId ?? (query.companyId as string | undefined);
  if (companyId) filter.companyId = companyId;
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.productId) filter.productId = query.productId;
  if (query.type) filter.type = query.type;
  if (search) {
    filter.$or = [
      { referenceNumber: { $regex: search, $options: 'i' } },
      { notes: { $regex: search, $options: 'i' } },
      { batchNumber: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    StockMovementModel.find(filter)
      .populate('productId', 'name nameAr sku')
      .populate('warehouseId', 'code name nameAr')
      .populate('locationId', 'code fullPath')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    StockMovementModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}
