import type { FilterQuery } from 'mongoose';
import { WarehouseModel } from '../models/Warehouse.model.js';
import { WarehouseLocationModel, type IWarehouseLocation } from '../models/WarehouseLocation.model.js';
import { BadRequestError, NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';

const EXPECTED_PARENT_LEVEL: Record<string, string | null> = {
  zone: null,
  rack: 'zone',
  shelf: 'rack',
  bin: 'shelf',
};

export async function listLocations(
  query: Record<string, unknown>,
  scopedCompanyId?: string,
  allowedWarehouseIds: string[] | null = null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['fullPath', 'code', 'level', 'capacityUnits', 'createdAt'],
    'fullPath'
  );

  const filter: FilterQuery<IWarehouseLocation> = {};
  const companyId = scopedCompanyId ?? (query.companyId as string | undefined);
  if (companyId) filter.companyId = companyId;
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.level) filter.level = query.level;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [
      { fullPath: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { name: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    WarehouseLocationModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    WarehouseLocationModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getLocationById(id: string) {
  const location = await WarehouseLocationModel.findById(id).lean();
  if (!location) throw new NotFoundError('Warehouse location');
  return location;
}

export async function createLocation(payload: {
  companyId: string;
  warehouseId: string;
  parentId?: string | null;
  level: 'zone' | 'rack' | 'shelf' | 'bin';
  code: string;
  name: string;
  locationType: IWarehouseLocation['locationType'];
  capacityUnits: number;
  status?: 'active' | 'blocked';
}) {
  const warehouse = await WarehouseModel.findById(payload.warehouseId).lean();
  if (!warehouse) throw new NotFoundError('Warehouse');

  const expectedParentLevel = EXPECTED_PARENT_LEVEL[payload.level];
  let fullPath = payload.code.trim().toUpperCase();

  if (expectedParentLevel === null) {
    if (payload.parentId) {
      throw new BadRequestError('Top-level zone cannot have a parent location');
    }
  } else {
    if (!payload.parentId) {
      throw new BadRequestError(`Location level '${payload.level}' requires a '${expectedParentLevel}' parentId`);
    }
    const parent = await WarehouseLocationModel.findById(payload.parentId).lean();
    if (!parent) throw new BadRequestError('Parent location does not exist');
    if (String(parent.warehouseId) !== String(payload.warehouseId)) {
      throw new BadRequestError('Parent location belongs to a different warehouse');
    }
    if (parent.level !== expectedParentLevel) {
      throw new BadRequestError(
        `Invalid hierarchy: '${payload.level}' must have parent level '${expectedParentLevel}', got '${parent.level}'`
      );
    }
    fullPath = `${parent.fullPath} / ${fullPath}`;
  }

  const created = await WarehouseLocationModel.create({
    ...payload,
    parentId: payload.parentId ?? null,
    fullPath,
  });
  return created.toObject();
}

export async function updateLocation(id: string, payload: Record<string, unknown>) {
  const existing = await WarehouseLocationModel.findById(id);
  if (!existing) throw new NotFoundError('Warehouse location');
  Object.assign(existing, payload);
  await existing.save();
  return existing.toObject();
}
