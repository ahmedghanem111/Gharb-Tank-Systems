import type { FilterQuery } from 'mongoose';
import { CategoryModel, type ICategory } from '../models/Category.model.js';
import { BadRequestError, NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';

export async function listCategories(query: Record<string, unknown>, scopedCompanyId?: string) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['code', 'name', 'status', 'createdAt'],
    'code'
  );

  const filter: FilterQuery<ICategory> = {};
  const companyId = (query.companyId as string | undefined) ?? scopedCompanyId;
  if (companyId) filter.companyId = companyId;
  if (query.status) filter.status = query.status;
  if (query.parentId === 'null') filter.parentId = null;
  else if (query.parentId) filter.parentId = query.parentId;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { nameAr: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    CategoryModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    CategoryModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getCategoryById(id: string) {
  const category = await CategoryModel.findById(id).lean();
  if (!category) throw new NotFoundError('Category');
  return category;
}

export async function createCategory(payload: Record<string, unknown>) {
  if (payload.parentId) {
    const parent = await CategoryModel.findById(payload.parentId).lean();
    if (!parent) throw new BadRequestError('Parent category does not exist');
  }
  const created = await CategoryModel.create(payload);
  return created.toObject();
}

export async function updateCategory(id: string, payload: Record<string, unknown>) {
  const existing = await CategoryModel.findById(id);
  if (!existing) throw new NotFoundError('Category');
  if (payload.parentId && String(payload.parentId) === id) {
    throw new BadRequestError('Category cannot be its own parent');
  }
  Object.assign(existing, payload);
  await existing.save();
  return existing.toObject();
}
