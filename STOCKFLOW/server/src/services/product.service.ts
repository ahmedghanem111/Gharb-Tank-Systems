import type { FilterQuery } from 'mongoose';
import { ProductModel, type IProduct } from '../models/Product.model.js';
import { ConflictError, NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';

export async function listProducts(query: Record<string, unknown>, scopedCompanyId?: string) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['name', 'sku', 'purchasePrice', 'sellingPrice', 'status', 'createdAt', 'updatedAt'],
    'createdAt'
  );

  const filter: FilterQuery<IProduct> = {};
  const companyId = (query.companyId as string | undefined) ?? scopedCompanyId;
  if (companyId) filter.companyId = companyId;
  if (query.categoryId) filter.categoryId = query.categoryId;
  if (query.brandId) filter.brandId = query.brandId;
  if (query.status) filter.status = query.status;
  if (query.trackingType) filter.trackingType = query.trackingType;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { nameAr: { $regex: search, $options: 'i' } },
      { sku: { $regex: search, $options: 'i' } },
      { barcode: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    ProductModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    ProductModel.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta(total, page, pageSize),
  };
}

export async function getProductById(id: string) {
  const product = await ProductModel.findById(id).lean();
  if (!product) throw new NotFoundError('Product');
  return product;
}

export async function createProduct(payload: Record<string, unknown>) {
  const existing = await ProductModel.findOne({
    companyId: payload.companyId,
    sku: String(payload.sku).trim().toUpperCase(),
  }).lean();
  if (existing) {
    throw new ConflictError(`SKU '${payload.sku}' already exists for this company`);
  }
  const created = await ProductModel.create(payload);
  return created.toObject();
}

export async function updateProduct(id: string, payload: Record<string, unknown>) {
  const existing = await ProductModel.findById(id);
  if (!existing) throw new NotFoundError('Product');

  if (payload.sku) {
    const normalizedSku = String(payload.sku).trim().toUpperCase();
    const conflict = await ProductModel.findOne({
      companyId: existing.companyId,
      sku: normalizedSku,
      _id: { $ne: existing._id },
    }).lean();
    if (conflict) {
      throw new ConflictError(`SKU '${normalizedSku}' already exists for this company`);
    }
  }

  Object.assign(existing, payload);
  await existing.save();
  return existing.toObject();
}

export async function archiveProduct(id: string) {
  const existing = await ProductModel.findById(id);
  if (!existing) throw new NotFoundError('Product');
  existing.status = 'archived';
  await existing.save();
  return existing.toObject();
}
