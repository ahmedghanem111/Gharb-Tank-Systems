import type { FilterQuery } from 'mongoose';
import { BrandModel, type IBrand } from '../models/Brand.model.js';
import { NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';

export async function listBrands(query: Record<string, unknown>, scopedCompanyId?: string) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['code', 'name', 'country', 'status', 'createdAt'],
    'code'
  );

  const filter: FilterQuery<IBrand> = {};
  const companyId = (query.companyId as string | undefined) ?? scopedCompanyId;
  if (companyId) filter.companyId = companyId;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { nameAr: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    BrandModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    BrandModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getBrandById(id: string) {
  const brand = await BrandModel.findById(id).lean();
  if (!brand) throw new NotFoundError('Brand');
  return brand;
}

export async function createBrand(payload: Record<string, unknown>) {
  const created = await BrandModel.create(payload);
  return created.toObject();
}

export async function updateBrand(id: string, payload: Record<string, unknown>) {
  const existing = await BrandModel.findById(id);
  if (!existing) throw new NotFoundError('Brand');
  Object.assign(existing, payload);
  await existing.save();
  return existing.toObject();
}
