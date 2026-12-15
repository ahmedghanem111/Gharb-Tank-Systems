import type { FilterQuery } from 'mongoose';
import { BatchModel, type IBatch } from '../models/Batch.model.js';
import { SerialNumberModel, type ISerialNumber } from '../models/SerialNumber.model.js';
import { NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';

export async function listBatches(
  query: Record<string, unknown>,
  companyId: string,
  allowedWarehouseIds: string[] | null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['expiryDate', 'quantity', 'batchNumber', 'createdAt'],
    'expiryDate'
  );

  const filter: FilterQuery<IBatch> = { companyId };
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.productId) filter.productId = query.productId;
  if (query.status) filter.status = query.status;
  if (query.expiringWithinDays) {
    const days = Number(query.expiringWithinDays);
    if (Number.isFinite(days) && days > 0) {
      filter.expiryDate = { $lte: new Date(Date.now() + days * 86400_000) };
    }
  }
  if (search) {
    filter.batchNumber = { $regex: search, $options: 'i' };
  }

  const [items, total] = await Promise.all([
    BatchModel.find(filter)
      .populate('productId', 'name nameAr sku')
      .populate('warehouseId', 'code name nameAr')
      .populate('locationId', 'code fullPath')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    BatchModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function updateBatchStatus(
  id: string,
  companyId: string,
  status: IBatch['status'],
  actor: AuditActor
) {
  const batch = await BatchModel.findOne({ _id: id, companyId });
  if (!batch) throw new NotFoundError('Batch');
  const prevStatus = batch.status;
  batch.status = status;
  await batch.save();

  await recordAuditEvent({
    companyId,
    actor,
    action: 'UPDATE_BATCH_STATUS',
    module: 'Batches',
    recordLabel: batch.batchNumber,
    previousValues: { status: prevStatus },
    newValues: { status },
    outcome: 'success',
  });
  return batch.toObject();
}

export async function listSerials(
  query: Record<string, unknown>,
  companyId: string,
  allowedWarehouseIds: string[] | null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['serialNumber', 'status', 'receivedAt', 'createdAt'],
    'receivedAt'
  );

  const filter: FilterQuery<ISerialNumber> = { companyId };
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.productId) filter.productId = query.productId;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.serialNumber = { $regex: search, $options: 'i' };
  }

  const [items, total] = await Promise.all([
    SerialNumberModel.find(filter)
      .populate('productId', 'name nameAr sku')
      .populate('warehouseId', 'code name nameAr')
      .populate('locationId', 'code fullPath')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    SerialNumberModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}
