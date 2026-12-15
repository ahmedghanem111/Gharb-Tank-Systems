import type { FilterQuery } from 'mongoose';
import { ProductModel } from '../models/Product.model.js';
import { StockAdjustmentModel, type IStockAdjustment } from '../models/StockAdjustment.model.js';
import { StockMovementModel } from '../models/StockMovement.model.js';
import { StoreSettingsModel } from '../models/StoreSettings.model.js';
import { WarehouseModel } from '../models/Warehouse.model.js';
import { WarehouseLocationModel } from '../models/WarehouseLocation.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { nextDocumentNumber } from '../utils/documentNumber.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { runInTransaction } from '../utils/transaction.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { emitOperationalNotification } from './notification.service.js';
import { postStockTransaction, reverseStockTransaction } from './stockEngine.service.js';

export interface StockAdjustmentItemInput {
  productId: string;
  locationId: string;
  quantityDelta: number;
  batchNumber?: string;
  expiryDate?: string;
  serialNumbers?: string[];
}

export async function listStockAdjustments(
  query: Record<string, unknown>,
  companyId: string,
  allowedWarehouseIds: string[] | null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['adjustmentNumber', 'adjustmentType', 'status', 'postedAt', 'createdAt'],
    'createdAt'
  );

  const filter: FilterQuery<IStockAdjustment> = { companyId };
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.adjustmentType) filter.adjustmentType = query.adjustmentType;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [
      { adjustmentNumber: { $regex: search, $options: 'i' } },
      { reason: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    StockAdjustmentModel.find(filter)
      .populate('warehouseId', 'code name nameAr')
      .populate('items.productId', 'sku name nameAr baseUnit trackingType')
      .populate('items.locationId', 'code fullPath')
      .populate('createdBy', 'fullName email')
      .populate('approvedBy', 'fullName email')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    StockAdjustmentModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getStockAdjustmentById(id: string, companyId: string) {
  const doc = await StockAdjustmentModel.findOne({ _id: id, companyId })
    .populate('warehouseId', 'code name nameAr')
    .populate('items.productId', 'sku name nameAr baseUnit trackingType')
    .populate('items.locationId', 'code fullPath')
    .lean();
  if (!doc) throw new NotFoundError('StockAdjustment');
  return doc;
}

export async function createStockAdjustment(
  companyId: string,
  payload: {
    warehouseId: string;
    adjustmentType: IStockAdjustment['adjustmentType'];
    reason: string;
    items: StockAdjustmentItemInput[];
    supportingDocuments?: string[];
  },
  actor: AuditActor
) {
  const warehouse = await WarehouseModel.findOne({ _id: payload.warehouseId, companyId }).lean();
  if (!warehouse || warehouse.status !== 'active') {
    throw new BadRequestError('Invalid or inactive warehouse');
  }

  if (!payload.items.length) {
    throw new BadRequestError('Adjustment must contain at least one item');
  }

  const productIds = [...new Set(payload.items.map((i) => String(i.productId)))];
  const products = await ProductModel.find({
    _id: { $in: productIds },
    companyId,
    status: 'active',
  }).lean();
  const productById = new Map(products.map((p) => [String(p._id), p]));

  for (const item of payload.items) {
    if (!Number.isFinite(item.quantityDelta) || item.quantityDelta === 0) {
      throw new BadRequestError('Each adjustment item requires a non-zero quantityDelta');
    }
    if (payload.adjustmentType === 'increase' && item.quantityDelta < 0) {
      throw new BadRequestError("Adjustment type 'increase' requires positive quantityDelta");
    }
    if (
      ['decrease', 'damage', 'loss'].includes(payload.adjustmentType) &&
      item.quantityDelta > 0
    ) {
      throw new BadRequestError(`Adjustment type '${payload.adjustmentType}' requires negative quantityDelta`);
    }
    const prod = productById.get(String(item.productId));
    if (!prod) {
      throw new BadRequestError('One or more products are invalid, inactive, or outside company scope');
    }
    const loc = await WarehouseLocationModel.findOne({
      _id: item.locationId,
      companyId,
      warehouseId: payload.warehouseId,
    }).lean();
    if (!loc || loc.status === 'blocked') {
      throw new BadRequestError('Invalid or blocked adjustment location');
    }
    if ((prod.trackingType === 'batch' || prod.trackingType === 'expiry') && item.quantityDelta > 0) {
      if (!item.batchNumber?.trim()) {
        throw new BadRequestError(`Product '${prod.sku}' requires batchNumber for positive adjustment`);
      }
      if (prod.trackingType === 'expiry' && !item.expiryDate) {
        throw new BadRequestError(`Product '${prod.sku}' requires expiryDate for positive adjustment`);
      }
    }
    if (prod.trackingType === 'serial') {
      const serials = (item.serialNumbers ?? []).map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (new Set(serials).size !== Math.abs(item.quantityDelta)) {
        throw new BadRequestError(
          `Product '${prod.sku}' requires unique serialNumbers matching adjustment quantity (${Math.abs(item.quantityDelta)})`
        );
      }
    }
  }

  return runInTransaction(async (session) => {
    const adjustmentNumber = await nextDocumentNumber(companyId, 'stock_adjustment', session);
    const [created] = await StockAdjustmentModel.create(
      [
        {
          companyId,
          adjustmentNumber,
          warehouseId: payload.warehouseId,
          adjustmentType: payload.adjustmentType,
          reason: payload.reason,
          items: payload.items.map((item) => ({
            productId: item.productId,
            locationId: item.locationId,
            quantityDelta: item.quantityDelta,
            batchNumber: item.batchNumber?.trim().toUpperCase(),
            expiryDate: item.expiryDate ? new Date(item.expiryDate) : undefined,
            serialNumbers: (item.serialNumbers ?? []).map((s) => s.trim().toUpperCase()),
          })),
          supportingDocuments: payload.supportingDocuments ?? [],
          status: 'draft',
          createdBy: actor.userId,
        },
      ],
      { session }
    );

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'CREATE_STOCK_ADJUSTMENT',
        module: 'StockAdjustments',
        recordLabel: created.adjustmentNumber,
        referenceNumber: created.adjustmentNumber,
        newValues: {
          adjustmentType: created.adjustmentType,
          itemCount: created.items.length,
        },
        outcome: 'success',
      },
      session
    );

    return created.toObject();
  });
}

export async function submitStockAdjustment(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const doc = await StockAdjustmentModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('StockAdjustment');
    if (doc.status !== 'draft') {
      throw new ConflictError(`Cannot submit adjustment in '${doc.status}' status`);
    }

    const prev = doc.status;
    doc.status = 'pending_approval';
    await doc.save({ session });

    await emitOperationalNotification(
      {
        companyId,
        category: 'approval',
        title: 'Adjustment Approval Required',
        titleAr: 'مطلوب اعتماد تسوية مخزون',
        message: `Adjustment ${doc.adjustmentNumber} is pending approval`,
        messageAr: `تسوية المخزون ${doc.adjustmentNumber} بانتظار الاعتماد`,
        actionLink: '/adjustments',
      },
      session
    );

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'SUBMIT_STOCK_ADJUSTMENT',
        module: 'StockAdjustments',
        recordLabel: doc.adjustmentNumber,
        referenceNumber: doc.adjustmentNumber,
        previousValues: { status: prev },
        newValues: { status: doc.status },
        outcome: 'success',
      },
      session
    );

    return doc.toObject();
  });
}

export async function approveStockAdjustment(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const doc = await StockAdjustmentModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('StockAdjustment');
    if (!['draft', 'pending_approval'].includes(doc.status)) {
      throw new ConflictError(`Cannot approve adjustment in '${doc.status}' status`);
    }

    const prev = doc.status;
    doc.status = 'approved';
    if (actor.userId) doc.approvedBy = actor.userId as unknown as IStockAdjustment['approvedBy'];
    await doc.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'APPROVE_STOCK_ADJUSTMENT',
        module: 'StockAdjustments',
        recordLabel: doc.adjustmentNumber,
        referenceNumber: doc.adjustmentNumber,
        previousValues: { status: prev },
        newValues: { status: doc.status },
        outcome: 'success',
      },
      session
    );

    return doc.toObject();
  });
}

export async function postStockAdjustment(
  id: string,
  companyId: string,
  idempotencyKey: string,
  actor: AuditActor
) {
  const replay = await StockAdjustmentModel.findOne({
    companyId,
    idempotencyKey,
    status: 'posted',
  }).lean();
  if (replay) {
    return { idempotentReplay: true, adjustment: replay, movements: [] };
  }

  return runInTransaction(
    async (session) => {
      const doc = await StockAdjustmentModel.findOne({ _id: id, companyId }).session(session);
      if (!doc) throw new NotFoundError('StockAdjustment');

      if (doc.status === 'posted') {
        if (doc.idempotencyKey === idempotencyKey) {
          return { idempotentReplay: true, adjustment: doc.toObject(), movements: [] };
        }
        throw new ConflictError(`StockAdjustment '${doc.adjustmentNumber}' is already posted`);
      }

      const settings = await StoreSettingsModel.findOne({ companyId }).session(session).lean();
      const requireApproval = settings?.requireAdjustmentApproval ?? true;

      if (requireApproval && doc.status !== 'approved') {
        throw new ConflictError('StockAdjustment must be approved before posting');
      }
      if (!requireApproval && !['draft', 'pending_approval', 'approved'].includes(doc.status)) {
        throw new ConflictError(`Cannot post adjustment in '${doc.status}' status`);
      }

      const movements = [];
      for (let i = 0; i < doc.items.length; i++) {
        const item = doc.items[i];
        const isIncrease = item.quantityDelta > 0;
        const result = await postStockTransaction(
          {
            companyId,
            productId: String(item.productId),
            warehouseId: String(doc.warehouseId),
            locationId: String(item.locationId),
            type: isIncrease ? 'adjustment_in' : 'adjustment_out',
            direction: isIncrease ? 'inbound' : 'outbound',
            quantity: Math.abs(item.quantityDelta),
            referenceNumber: doc.adjustmentNumber,
            referenceType: 'stock_adjustment',
            referenceId: String(doc._id),
            idempotencyKey: `${idempotencyKey}:item:${i}`,
            batchNumber: item.batchNumber,
            expiryDate: item.expiryDate ? item.expiryDate.toISOString() : undefined,
            serialNumbers: item.serialNumbers,
            notes: `${doc.adjustmentType}: ${doc.reason}`,
          },
          actor,
          session
        );
        movements.push(result.movement);
      }

      doc.status = 'posted';
      doc.idempotencyKey = idempotencyKey;
      doc.postedAt = new Date();
      if (!doc.approvedBy && actor.userId) {
        doc.approvedBy = actor.userId as unknown as IStockAdjustment['approvedBy'];
      }
      await doc.save({ session });

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'POST_STOCK_ADJUSTMENT',
          module: 'StockAdjustments',
          recordLabel: doc.adjustmentNumber,
          referenceNumber: doc.adjustmentNumber,
          newValues: { status: 'posted', postedLines: movements.length },
          outcome: 'success',
        },
        session
      );

      await emitOperationalNotification(
        {
          companyId,
          category: 'discrepancy',
          title: 'Stock Adjustment Posted',
          titleAr: 'تم ترحيل تسوية المخزون',
          message: `Adjustment ${doc.adjustmentNumber} posted (${movements.length} line(s))`,
          messageAr: `تم ترحيل تسوية المخزون ${doc.adjustmentNumber} (${movements.length} بند)`,
          actionLink: '/adjustments',
        },
        session
      );

      return { idempotentReplay: false, adjustment: doc.toObject(), movements };
    },
    { requireTransaction: true }
  );
}

export async function reversePostedStockAdjustment(
  id: string,
  companyId: string,
  idempotencyKey: string,
  reason: string,
  actor: AuditActor
) {
  const replay = await StockAdjustmentModel.findOne({
    companyId,
    reverseIdempotencyKey: idempotencyKey,
    status: 'reversed',
  }).lean();
  if (replay) return { idempotentReplay: true, adjustment: replay, reversals: [] };

  return runInTransaction(
    async (session) => {
      const doc = await StockAdjustmentModel.findOne({ _id: id, companyId }).session(session);
      if (!doc) throw new NotFoundError('StockAdjustment');
      if (doc.status === 'reversed') {
        if (doc.reverseIdempotencyKey === idempotencyKey) {
          return { idempotentReplay: true, adjustment: doc.toObject(), reversals: [] };
        }
        throw new ConflictError(`StockAdjustment '${doc.adjustmentNumber}' has already been reversed`);
      }
      if (doc.status !== 'posted') {
        throw new ConflictError('Only posted StockAdjustments can be reversed');
      }

      const movements = await StockMovementModel.find({
        companyId,
        referenceType: 'stock_adjustment',
        referenceId: doc._id,
        type: { $in: ['adjustment_in', 'adjustment_out'] },
      }).session(session);

      const reversals = [];
      for (let i = 0; i < movements.length; i++) {
        const rev = await reverseStockTransaction(
          {
            companyId,
            movementId: String(movements[i]._id),
            idempotencyKey: `${idempotencyKey}:rev:${i}`,
            reason,
          },
          actor,
          session
        );
        reversals.push(rev.reversalMovement);
      }

      doc.status = 'reversed';
      doc.reverseIdempotencyKey = idempotencyKey;
      await doc.save({ session });

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'REVERSE_STOCK_ADJUSTMENT',
          module: 'StockAdjustments',
          recordLabel: doc.adjustmentNumber,
          referenceNumber: doc.adjustmentNumber,
          newValues: { reason, reversalsCount: reversals.length },
          outcome: 'success',
        },
        session
      );

      return { idempotentReplay: false, adjustment: doc.toObject(), reversals };
    },
    { requireTransaction: true }
  );
}

export async function cancelStockAdjustment(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const doc = await StockAdjustmentModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('StockAdjustment');
    if (['posted', 'reversed'].includes(doc.status)) {
      throw new ConflictError(`Cannot cancel stock adjustment in '${doc.status}' status`);
    }
    if (doc.status === 'cancelled') return doc.toObject();

    const prev = doc.status;
    doc.status = 'cancelled';
    await doc.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'CANCEL_STOCK_ADJUSTMENT',
        module: 'StockAdjustments',
        recordLabel: doc.adjustmentNumber,
        referenceNumber: doc.adjustmentNumber,
        previousValues: { status: prev },
        newValues: { status: 'cancelled' },
        outcome: 'success',
      },
      session
    );

    return doc.toObject();
  });
}
