import type { FilterQuery } from 'mongoose';
import { WarehouseModel, type IWarehouse } from '../models/Warehouse.model.js';
import { NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';

export async function listWarehouses(
  query: Record<string, unknown>,
  scopedCompanyId?: string,
  allowedWarehouseIds: string[] | null = null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['code', 'name', 'status', 'capacityUnits', 'createdAt'],
    'code'
  );

  const filter: FilterQuery<IWarehouse> = {};
  const companyId = scopedCompanyId ?? (query.companyId as string | undefined);
  if (companyId) filter.companyId = companyId;
  if (allowedWarehouseIds !== null) filter._id = { $in: allowedWarehouseIds };
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { nameAr: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    WarehouseModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    WarehouseModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getWarehouseById(id: string) {
  const warehouse = await WarehouseModel.findById(id).lean();
  if (!warehouse) throw new NotFoundError('Warehouse');
  return warehouse;
}

export async function createWarehouse(payload: Record<string, unknown>) {
  const created = await WarehouseModel.create(payload);
  return created.toObject();
}

export async function updateWarehouse(id: string, payload: Record<string, unknown>) {
  const existing = await WarehouseModel.findById(id);
  if (!existing) throw new NotFoundError('Warehouse');
  Object.assign(existing, payload);
  await existing.save();
  return existing.toObject();
}
