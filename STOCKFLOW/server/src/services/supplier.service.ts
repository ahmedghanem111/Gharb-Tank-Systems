import type { FilterQuery } from 'mongoose';
import { SupplierModel, type ISupplier } from '../models/Supplier.model.js';
import { NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';

export async function listSuppliers(query: Record<string, unknown>, scopedCompanyId?: string) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['code', 'name', 'leadTimeDays', 'onTimeRate', 'status', 'createdAt'],
    'code'
  );

  const filter: FilterQuery<ISupplier> = {};
  const companyId = (query.companyId as string | undefined) ?? scopedCompanyId;
  if (companyId) filter.companyId = companyId;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { nameAr: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { contactPerson: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    SupplierModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    SupplierModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getSupplierById(id: string) {
  const supplier = await SupplierModel.findById(id).lean();
  if (!supplier) throw new NotFoundError('Supplier');
  return supplier;
}

export async function createSupplier(payload: Record<string, unknown>) {
  const created = await SupplierModel.create(payload);
  return created.toObject();
}

export async function updateSupplier(id: string, payload: Record<string, unknown>) {
  const existing = await SupplierModel.findById(id);
  if (!existing) throw new NotFoundError('Supplier');
  Object.assign(existing, payload);
  await existing.save();
  return existing.toObject();
}
