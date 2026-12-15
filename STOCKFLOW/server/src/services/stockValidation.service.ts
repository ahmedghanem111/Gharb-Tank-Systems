import type { ClientSession } from 'mongoose';
import { BatchModel } from '../models/Batch.model.js';
import { CompanyModel, type ICompany } from '../models/Company.model.js';
import { ProductModel, type IProduct } from '../models/Product.model.js';
import { SerialNumberModel } from '../models/SerialNumber.model.js';
import { WarehouseModel, type IWarehouse } from '../models/Warehouse.model.js';
import {
  WarehouseLocationModel,
  type IWarehouseLocation,
} from '../models/WarehouseLocation.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import type { EffectiveStockPolicy } from './stockPolicy.service.js';
import { resolveBatchByPolicy } from './stockPolicy.service.js';

export interface ValidatedStockContext {
  company: ICompany;
  product: IProduct;
  warehouse: IWarehouse;
  location: IWarehouseLocation;
  resolvedBatchId?: string;
  resolvedBatchNumber?: string;
  resolvedSerialIds: string[];
  normalizedSerials: string[];
}

export async function validateStockEntities(params: {
  companyId: string;
  productId: string;
  warehouseId: string;
  locationId: string;
  quantity: number;
  session: ClientSession;
}): Promise<{
  company: ICompany;
  product: IProduct;
  warehouse: IWarehouse;
  location: IWarehouseLocation;
}> {
  if (!Number.isFinite(params.quantity) || params.quantity <= 0) {
    throw new BadRequestError('Quantity must be a positive number greater than 0');
  }

  const [company, product, warehouse, location] = await Promise.all([
    CompanyModel.findById(params.companyId).session(params.session),
    ProductModel.findById(params.productId).session(params.session),
    WarehouseModel.findById(params.warehouseId).session(params.session),
    WarehouseLocationModel.findById(params.locationId).session(params.session),
  ]);

  if (!company) throw new NotFoundError('Company');
  if (company.status !== 'active') {
    throw new BadRequestError('Company is inactive and cannot post inventory transactions');
  }

  if (!product) throw new NotFoundError('Product');
  if (String(product.companyId) !== String(company._id)) {
    throw new BadRequestError('Product does not belong to the specified company');
  }
  if (product.status !== 'active') {
    throw new BadRequestError(`Product '${product.sku}' is '${product.status}' and cannot transact stock`);
  }

  if (!warehouse) throw new NotFoundError('Warehouse');
  if (String(warehouse.companyId) !== String(company._id)) {
    throw new BadRequestError('Warehouse does not belong to the specified company');
  }
  if (warehouse.status !== 'active') {
    throw new BadRequestError(`Warehouse '${warehouse.code}' is '${warehouse.status}' and cannot transact stock`);
  }

  if (!location) throw new NotFoundError('Warehouse location');
  if (String(location.warehouseId) !== String(warehouse._id)) {
    throw new BadRequestError('Location does not belong to the specified warehouse');
  }
  if (location.status === 'blocked') {
    throw new BadRequestError(`Location '${location.fullPath}' is blocked`);
  }

  return { company, product, warehouse, location };
}

export async function validateAndApplyTrackingForPosting(params: {
  companyId: string;
  product: IProduct;
  warehouseId: string;
  locationId: string;
  direction: 'inbound' | 'outbound';
  quantity: number;
  batchNumber?: string;
  productionDate?: string;
  expiryDate?: string;
  serialNumbers?: string[];
  policy: EffectiveStockPolicy;
  session: ClientSession;
}): Promise<{
  batchId?: string;
  batchNumber?: string;
  serialIds: string[];
  normalizedSerials: string[];
}> {
  const { product, direction, quantity, session } = params;
  let resolvedBatchId: string | undefined;
  let resolvedBatchNumber = params.batchNumber?.trim().toUpperCase();
  const serialIds: string[] = [];
  const normalizedSerials = (params.serialNumbers ?? []).map((s) => s.trim().toUpperCase());

  if (product.trackingType === 'batch' || product.trackingType === 'expiry') {
    if (direction === 'inbound') {
      if (!resolvedBatchNumber) {
        throw new BadRequestError(`Product '${product.sku}' requires a batchNumber for inbound posting`);
      }
      if (product.trackingType === 'expiry' && !params.expiryDate) {
        throw new BadRequestError(`Product '${product.sku}' requires an expiryDate for inbound posting`);
      }
      if (params.expiryDate && new Date(params.expiryDate).getTime() <= Date.now()) {
        throw new BadRequestError('Cannot receive already-expired batch stock');
      }

      const batch = await BatchModel.findOneAndUpdate(
        {
          companyId: params.companyId,
          productId: product._id,
          warehouseId: params.warehouseId,
          locationId: params.locationId,
          batchNumber: resolvedBatchNumber,
        },
        {
          $inc: { quantity },
          $setOnInsert: {
            productionDate: params.productionDate ? new Date(params.productionDate) : undefined,
            expiryDate: params.expiryDate ? new Date(params.expiryDate) : undefined,
            reservedQty: 0,
            status: 'available',
          },
        },
        { upsert: true, new: true, session, runValidators: true }
      );
      resolvedBatchId = String(batch._id);
    } else {
      // Outbound batch resolution (explicit batch or FIFO/FEFO policy)
      let batch = resolvedBatchNumber
        ? await BatchModel.findOne({
            companyId: params.companyId,
            productId: product._id,
            warehouseId: params.warehouseId,
            locationId: params.locationId,
            batchNumber: resolvedBatchNumber,
          }).session(session)
        : await resolveBatchByPolicy({
            companyId: params.companyId,
            productId: String(product._id),
            warehouseId: params.warehouseId,
            locationId: params.locationId,
            requiredQty: quantity,
            strategy: params.policy.allocationStrategy,
            session,
          });

      if (!batch) {
        throw new BadRequestError(
          `Batch '${resolvedBatchNumber}' not found at the specified warehouse location`
        );
      }
      if (['expired', 'recalled', 'quarantine'].includes(batch.status)) {
        throw new BadRequestError(`Batch '${batch.batchNumber}' has status '${batch.status}' and cannot be issued`);
      }
      if (batch.expiryDate && batch.expiryDate.getTime() <= Date.now()) {
        throw new BadRequestError(`Batch '${batch.batchNumber}' is expired and cannot be issued`);
      }
      const availableBatchQty = batch.quantity - batch.reservedQty;
      if (availableBatchQty < quantity) {
        throw new BadRequestError(
          `Insufficient available quantity in batch '${batch.batchNumber}' (available: ${availableBatchQty}, requested: ${quantity})`
        );
      }

      batch.quantity -= quantity;
      await batch.save({ session });
      resolvedBatchId = String(batch._id);
      resolvedBatchNumber = batch.batchNumber;
    }
  }

  if (product.trackingType === 'serial') {
    if (!Number.isInteger(quantity)) {
      throw new BadRequestError('Serial-tracked products require an integer quantity');
    }
    if (normalizedSerials.length !== quantity) {
      throw new BadRequestError(
        `Product '${product.sku}' requires exactly ${quantity} serial number(s), received ${normalizedSerials.length}`
      );
    }
    const uniqueSet = new Set(normalizedSerials);
    if (uniqueSet.size !== normalizedSerials.length) {
      throw new BadRequestError('Duplicate serial numbers provided in transaction request');
    }

    if (direction === 'inbound') {
      const existing = await SerialNumberModel.find({
        companyId: params.companyId,
        productId: product._id,
        serialNumber: { $in: normalizedSerials },
      }).session(session);

      if (existing.length > 0) {
        throw new ConflictError(
          `Serial number(s) already registered: ${existing.map((e) => e.serialNumber).join(', ')}`
        );
      }

      const docs = normalizedSerials.map((sn) => ({
        companyId: params.companyId,
        serialNumber: sn,
        productId: product._id,
        warehouseId: params.warehouseId,
        locationId: params.locationId,
        batchId: resolvedBatchId,
        status: 'available' as const,
        receivedAt: new Date(),
      }));
      const createdSerials = await SerialNumberModel.insertMany(docs, { session });
      for (const s of createdSerials) serialIds.push(String(s._id));
    } else {
      const serialDocs = await SerialNumberModel.find({
        companyId: params.companyId,
        productId: product._id,
        warehouseId: params.warehouseId,
        locationId: params.locationId,
        serialNumber: { $in: normalizedSerials },
      }).session(session);

      if (serialDocs.length !== normalizedSerials.length) {
        throw new BadRequestError(
          'One or more serial numbers do not exist at the specified warehouse location'
        );
      }
      for (const doc of serialDocs) {
        if (doc.status !== 'available') {
          throw new BadRequestError(
            `Serial number '${doc.serialNumber}' is '${doc.status}' and cannot be dispatched`
          );
        }
        doc.status = 'dispatched';
        await doc.save({ session });
        serialIds.push(String(doc._id));
      }
    }
  }

  return {
    batchId: resolvedBatchId,
    batchNumber: resolvedBatchNumber,
    serialIds,
    normalizedSerials,
  };
}
