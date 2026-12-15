import type { FilterQuery } from 'mongoose';
import { BatchModel } from '../models/Batch.model.js';
import { ProductModel } from '../models/Product.model.js';
import { StockAdjustmentModel, type IStockAdjustment } from '../models/StockAdjustment.model.js';
import { StockBalanceModel } from '../models/StockBalance.model.js';
import { StockCountModel, type IStockCount } from '../models/StockCount.model.js';
import { StockMovementModel } from '../models/StockMovement.model.js';
import { UserModel } from '../models/User.model.js';
import { WarehouseModel } from '../models/Warehouse.model.js';
import { WarehouseLocationModel } from '../models/WarehouseLocation.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { nextDocumentNumber } from '../utils/documentNumber.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { runInTransaction } from '../utils/transaction.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { emitOperationalNotification } from './notification.service.js';
import { postStockTransaction } from './stockEngine.service.js';

function sanitizeBlindCount<T extends { blindCounting?: boolean; status: string; items: unknown[] }>(
  doc: T,
  revealSystemQty: boolean
): T {
  const preReviewStatuses = ['draft', 'in_progress', 'recount'];
  if (!doc.blindCounting || (revealSystemQty && !preReviewStatuses.includes(doc.status)) || !preReviewStatuses.includes(doc.status)) {
    return doc;
  }
  return {
    ...doc,
    items: (doc.items as Record<string, unknown>[]).map((item) => ({
      ...item,
      systemQty: undefined,
      varianceQty: undefined,
    })),
  };
}

export async function listStockCounts(
  query: Record<string, unknown>,
  companyId: string,
  allowedWarehouseIds: string[] | null,
  revealSystemQty = false
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['countNumber', 'countType', 'snapshotAt', 'status', 'postedAt', 'createdAt'],
    'createdAt'
  );

  const filter: FilterQuery<IStockCount> = { companyId };
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.countType) filter.countType = query.countType;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [{ countNumber: { $regex: search, $options: 'i' } }];
  }

  const [rawItems, total] = await Promise.all([
    StockCountModel.find(filter)
      .populate('warehouseId', 'code name nameAr')
      .populate('assignedTo', 'fullName email')
      .populate('items.productId', 'sku name nameAr baseUnit')
      .populate('items.locationId', 'code fullPath')
      .populate('reconciliationAdjustmentId', 'adjustmentNumber status')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    StockCountModel.countDocuments(filter),
  ]);

  const items = rawItems.map((doc) => sanitizeBlindCount(doc, revealSystemQty));
  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getStockCountById(
  id: string,
  companyId: string,
  revealSystemQty = false
) {
  const doc = await StockCountModel.findOne({ _id: id, companyId })
    .populate('warehouseId', 'code name nameAr')
    .populate('assignedTo', 'fullName email')
    .populate('items.productId', 'sku name nameAr baseUnit trackingType')
    .populate('items.locationId', 'code fullPath')
    .populate('reconciliationAdjustmentId', 'adjustmentNumber status')
    .lean();
  if (!doc) throw new NotFoundError('StockCount');
  return sanitizeBlindCount(doc, revealSystemQty);
}

export async function createStockCount(
  companyId: string,
  payload: {
    countType: IStockCount['countType'];
    warehouseId: string;
    blindCounting?: boolean;
    assignedTo?: string;
    locationIds?: string[];
    productIds?: string[];
    notes?: string;
  },
  actor: AuditActor
) {
  const warehouse = await WarehouseModel.findOne({ _id: payload.warehouseId, companyId }).lean();
  if (!warehouse || warehouse.status !== 'active') {
    throw new BadRequestError('Invalid or inactive warehouse');
  }

  if (payload.assignedTo) {
    const assignee = await UserModel.findOne({
      _id: payload.assignedTo,
      companyId,
      status: 'active',
    }).lean();
    if (!assignee) {
      throw new BadRequestError('Assigned counter user is invalid or inactive');
    }
  }

  if (payload.locationIds?.length) {
    const locs = await WarehouseLocationModel.find({
      _id: { $in: payload.locationIds },
      companyId,
      warehouseId: payload.warehouseId,
    }).lean();
    if (locs.length !== new Set(payload.locationIds).size) {
      throw new BadRequestError('One or more locationIds do not belong to the target warehouse');
    }
  }

  const balanceFilter: Record<string, unknown> = {
    companyId,
    warehouseId: payload.warehouseId,
  };
  if (payload.locationIds?.length) {
    balanceFilter.locationId = { $in: payload.locationIds };
  }
  if (payload.productIds?.length) {
    balanceFilter.productId = { $in: payload.productIds };
  }

  const balances = await StockBalanceModel.find(balanceFilter).lean();
  const productIdsInBalances = [...new Set(balances.map((b) => String(b.productId)))];
  const products = productIdsInBalances.length
    ? await ProductModel.find({ _id: { $in: productIdsInBalances }, companyId }).lean()
    : [];
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  const items: Array<{
    productId: (typeof balances)[number]['productId'];
    locationId: (typeof balances)[number]['locationId'];
    batchNumber?: string;
    systemQty: number;
    recountRequested: boolean;
  }> = [];

  for (const b of balances) {
    const prod = productMap.get(String(b.productId));
    if (prod && (prod.trackingType === 'batch' || prod.trackingType === 'expiry')) {
      const batches = await BatchModel.find({
        companyId,
        productId: b.productId,
        warehouseId: b.warehouseId,
        locationId: b.locationId,
        quantity: { $gt: 0 },
      }).lean();
      if (batches.length > 0) {
        for (const bat of batches) {
          items.push({
            productId: b.productId,
            locationId: b.locationId,
            batchNumber: bat.batchNumber,
            systemQty: bat.quantity,
            recountRequested: false,
          });
        }
        continue;
      }
    }
    items.push({
      productId: b.productId,
      locationId: b.locationId,
      systemQty: b.onHandQty,
      recountRequested: false,
    });
  }

  if (items.length === 0 && payload.productIds?.length && payload.locationIds?.length) {
    const loc = await WarehouseLocationModel.findOne({
      _id: payload.locationIds[0],
      companyId,
      warehouseId: payload.warehouseId,
    }).lean();
    if (!loc) throw new NotFoundError('WarehouseLocation');
    const explicitProds = await ProductModel.find({
      _id: { $in: payload.productIds },
      companyId,
      status: 'active',
    }).lean();
    if (explicitProds.length !== new Set(payload.productIds).size) {
      throw new BadRequestError('One or more specified products are invalid or inactive');
    }
    for (const prod of explicitProds) {
      items.push({
        productId: prod._id as unknown as (typeof items)[number]['productId'],
        locationId: loc._id as unknown as (typeof items)[number]['locationId'],
        systemQty: 0,
        recountRequested: false,
      });
    }
  }

  if (items.length === 0) {
    throw new BadRequestError(
      'No matching inventory balances or target locations found for stock count'
    );
  }

  return runInTransaction(async (session) => {
    const countNumber = await nextDocumentNumber(companyId, 'stock_count', session);
    const [created] = await StockCountModel.create(
      [
        {
          companyId,
          countNumber,
          countType: payload.countType,
          warehouseId: payload.warehouseId,
          blindCounting: payload.blindCounting ?? true,
          snapshotAt: new Date(),
          assignedTo: payload.assignedTo,
          items,
          notes: payload.notes ?? '',
          status: 'in_progress',
          createdBy: actor.userId,
        },
      ],
      { session }
    );

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'CREATE_STOCK_COUNT',
        module: 'StockCounts',
        recordLabel: created.countNumber,
        referenceNumber: created.countNumber,
        newValues: {
          countType: created.countType,
          blindCounting: created.blindCounting,
          itemCount: created.items.length,
        },
        outcome: 'success',
      },
      session
    );

    return sanitizeBlindCount(created.toObject(), false);
  });
}

export async function recordPhysicalCounts(
  id: string,
  companyId: string,
  counts: Array<{
    itemId?: string;
    productId?: string;
    locationId?: string;
    physicalQty: number;
    varianceReason?: string;
  }>,
  actor: AuditActor,
  revealSystemQty = false
) {
  return runInTransaction(async (session) => {
    const doc = await StockCountModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('StockCount');
    if (!['draft', 'in_progress', 'recount'].includes(doc.status)) {
      throw new ConflictError(`Cannot record counts when status is '${doc.status}'`);
    }

    for (const entry of counts) {
      if (!Number.isFinite(entry.physicalQty) || entry.physicalQty < 0) {
        throw new BadRequestError('physicalQty must be a non-negative number');
      }
      const target = doc.items.find(
        (item) =>
          (entry.itemId && String((item as unknown as { _id: unknown })._id) === entry.itemId) ||
          (entry.productId &&
            entry.locationId &&
            String(item.productId) === entry.productId &&
            String(item.locationId) === entry.locationId)
      );
      if (!target) {
        throw new NotFoundError('StockCount item');
      }
      target.physicalQty = entry.physicalQty;
      target.varianceQty = entry.physicalQty - target.systemQty;
      if (entry.varianceReason !== undefined) target.varianceReason = entry.varianceReason;
      target.recountRequested = false;
    }

    if (doc.status === 'draft') doc.status = 'in_progress';
    await doc.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'RECORD_PHYSICAL_COUNT',
        module: 'StockCounts',
        recordLabel: doc.countNumber,
        referenceNumber: doc.countNumber,
        newValues: { updatedItems: counts.length },
        outcome: 'success',
      },
      session
    );

    return sanitizeBlindCount(doc.toObject(), revealSystemQty);
  });
}

export async function submitStockCount(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const doc = await StockCountModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('StockCount');
    if (!['in_progress', 'recount'].includes(doc.status)) {
      throw new ConflictError(`Cannot submit stock count in '${doc.status}' status`);
    }

    const uncounted = doc.items.filter((i) => typeof i.physicalQty !== 'number');
    if (uncounted.length > 0) {
      throw new BadRequestError(`${uncounted.length} item(s) still require a physical quantity entry`);
    }

    doc.status = 'submitted';
    await doc.save({ session });

    await emitOperationalNotification(
      {
        companyId,
        category: 'discrepancy',
        title: 'Stock Count Submitted for Review',
        titleAr: 'تم إرسال الجرد المخزني للمراجعة',
        message: `Stock count ${doc.countNumber} is ready for variance review and reconciliation`,
        messageAr: `الجرد المخزني ${doc.countNumber} جاهز لمراجعة الفروقات والتسوية`,
        actionLink: '/stocktaking',
      },
      session
    );

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'SUBMIT_STOCK_COUNT',
        module: 'StockCounts',
        recordLabel: doc.countNumber,
        referenceNumber: doc.countNumber,
        newValues: { status: 'submitted' },
        outcome: 'success',
      },
      session
    );

    return doc.toObject();
  });
}

export async function requestStockCountRecount(
  id: string,
  companyId: string,
  itemIds: string[] | undefined,
  notes: string | undefined,
  actor: AuditActor
) {
  return runInTransaction(async (session) => {
    const doc = await StockCountModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('StockCount');
    if (!['submitted', 'under_review'].includes(doc.status)) {
      throw new ConflictError(`Cannot request recount in '${doc.status}' status`);
    }

    for (const item of doc.items) {
      const rawId = String((item as unknown as { _id: unknown })._id);
      if (!itemIds || itemIds.length === 0 || itemIds.includes(rawId)) {
        item.recountRequested = true;
      }
    }
    doc.status = 'recount';
    if (notes) doc.notes = notes;
    await doc.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'REQUEST_STOCK_COUNT_RECOUNT',
        module: 'StockCounts',
        recordLabel: doc.countNumber,
        referenceNumber: doc.countNumber,
        newValues: { status: 'recount', itemCount: itemIds?.length ?? doc.items.length },
        outcome: 'success',
      },
      session
    );

    return sanitizeBlindCount(doc.toObject(), true);
  });
}

export async function approveStockCount(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const doc = await StockCountModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('StockCount');
    if (!['submitted', 'under_review'].includes(doc.status)) {
      throw new ConflictError(`Cannot approve stock count in '${doc.status}' status`);
    }
    doc.status = 'approved';
    if (actor.userId) doc.approvedBy = actor.userId as unknown as IStockCount['approvedBy'];
    await doc.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'APPROVE_STOCK_COUNT',
        module: 'StockCounts',
        recordLabel: doc.countNumber,
        referenceNumber: doc.countNumber,
        newValues: { status: 'approved' },
        outcome: 'success',
      },
      session
    );
    return doc.toObject();
  });
}

export async function approveAndReconcileStockCount(
  id: string,
  companyId: string,
  idempotencyKey: string,
  notes: string | undefined,
  actor: AuditActor
) {
  const replay = await StockCountModel.findOne({
    companyId,
    idempotencyKey,
    status: 'posted',
  }).lean();
  if (replay) {
    return { idempotentReplay: true, stockCount: replay, adjustment: null, movements: [] };
  }

  return runInTransaction(
    async (session) => {
      const doc = await StockCountModel.findOne({ _id: id, companyId }).session(session);
      if (!doc) throw new NotFoundError('StockCount');

      if (doc.status === 'posted') {
        if (doc.idempotencyKey === idempotencyKey) {
          return { idempotentReplay: true, stockCount: doc.toObject(), adjustment: null, movements: [] };
        }
        throw new ConflictError(`StockCount '${doc.countNumber}' is already posted`);
      }

      if (!['submitted', 'under_review', 'approved'].includes(doc.status)) {
        throw new ConflictError(`Cannot reconcile stock count in '${doc.status}' status`);
      }

      const adjustmentItems: Array<{
        productId: IStockAdjustment['items'][number]['productId'];
        locationId: IStockAdjustment['items'][number]['locationId'];
        quantityDelta: number;
        batchNumber?: string;
        expiryDate?: Date;
      }> = [];

      const movements = [];
      let concurrentMovementsCount = 0;

      for (const item of doc.items) {
        if (typeof item.physicalQty !== 'number') {
          throw new BadRequestError(
            'All stock count items must have a physicalQty before reconciliation'
          );
        }
        const variance = item.physicalQty - item.systemQty;
        item.varianceQty = variance;

        if (variance === 0) continue;

        const midCountMoves = await StockMovementModel.countDocuments({
          companyId,
          productId: item.productId,
          warehouseId: doc.warehouseId,
          locationId: item.locationId,
          postedAt: { $gt: doc.snapshotAt },
        }).session(session);
        concurrentMovementsCount += midCountMoves;

        let batchExpiry: Date | undefined;
        if (item.batchNumber && variance > 0) {
          const existingBatch = await BatchModel.findOne({
            companyId,
            productId: item.productId,
            warehouseId: doc.warehouseId,
            locationId: item.locationId,
            batchNumber: item.batchNumber,
          })
            .session(session)
            .lean();
          batchExpiry = existingBatch?.expiryDate;
        }

        adjustmentItems.push({
          productId: item.productId,
          locationId: item.locationId,
          quantityDelta: variance,
          batchNumber: item.batchNumber,
          expiryDate: batchExpiry,
        });
      }

      let reconciliationAdjustment = null;

      if (adjustmentItems.length > 0) {
        const adjustmentNumber = await nextDocumentNumber(companyId, 'stock_adjustment', session);
        const concurrencyNote =
          concurrentMovementsCount > 0
            ? ` [Concurrent movements during count: ${concurrentMovementsCount}]`
            : '';

        const [createdAdj] = await StockAdjustmentModel.create(
          [
            {
              companyId,
              adjustmentNumber,
              warehouseId: doc.warehouseId,
              adjustmentType: 'correction',
              reason:
                (notes?.trim() || `Reconciliation for Stock Count ${doc.countNumber}`) +
                concurrencyNote,
              items: adjustmentItems,
              status: 'posted',
              idempotencyKey: `${idempotencyKey}:adj`,
              postedAt: new Date(),
              createdBy: actor.userId,
              approvedBy: actor.userId,
            },
          ],
          { session }
        );

        for (let i = 0; i < adjustmentItems.length; i++) {
          const item = adjustmentItems[i];
          const isIncrease = item.quantityDelta > 0;
          const res = await postStockTransaction(
            {
              companyId,
              productId: String(item.productId),
              warehouseId: String(doc.warehouseId),
              locationId: String(item.locationId),
              type: isIncrease ? 'adjustment_in' : 'adjustment_out',
              direction: isIncrease ? 'inbound' : 'outbound',
              quantity: Math.abs(item.quantityDelta),
              referenceNumber: doc.countNumber,
              referenceType: 'stock_count',
              referenceId: String(doc._id),
              idempotencyKey: `${idempotencyKey}:line:${i}`,
              batchNumber: item.batchNumber,
              expiryDate: item.expiryDate ? item.expiryDate.toISOString() : undefined,
              notes: `Stock count reconciliation (${doc.countNumber} -> ${adjustmentNumber})${concurrencyNote}`,
            },
            actor,
            session
          );
          movements.push(res.movement);
        }

        doc.reconciliationAdjustmentId = createdAdj._id;
        reconciliationAdjustment = createdAdj.toObject();
      }

      doc.status = 'posted';
      doc.idempotencyKey = idempotencyKey;
      doc.postedAt = new Date();
      if (notes) doc.notes = notes;
      if (actor.userId) doc.approvedBy = actor.userId as unknown as IStockCount['approvedBy'];
      await doc.save({ session });

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'RECONCILE_STOCK_COUNT',
          module: 'StockCounts',
          recordLabel: doc.countNumber,
          referenceNumber: doc.countNumber,
          newValues: {
            status: 'posted',
            adjustedLines: adjustmentItems.length,
            concurrentMovementsDuringCount: concurrentMovementsCount,
            reconciliationAdjustmentId: doc.reconciliationAdjustmentId
              ? String(doc.reconciliationAdjustmentId)
              : undefined,
          },
          outcome: 'success',
        },
        session
      );

      await emitOperationalNotification(
        {
          companyId,
          category: 'discrepancy',
          title: 'Stock Count Reconciled',
          titleAr: 'تمت مطابقة وتسوية الجرد المخزني',
          message: `Stock count ${doc.countNumber} posted (${adjustmentItems.length} variance line(s) reconciled)`,
          messageAr: `تم ترحيل الجرد ${doc.countNumber} وتسوية ${adjustmentItems.length} بند اختلاف`,
          actionLink: '/stocktaking',
        },
        session
      );

      return {
        idempotentReplay: false,
        stockCount: doc.toObject(),
        adjustment: reconciliationAdjustment,
        movements,
        concurrentMovementsCount,
      };
    },
    { requireTransaction: true }
  );
}

export async function cancelStockCount(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const doc = await StockCountModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('StockCount');
    if (doc.status === 'posted') {
      throw new ConflictError('Cannot cancel a posted stock count');
    }
    if (doc.status === 'cancelled') return doc.toObject();

    const prev = doc.status;
    doc.status = 'cancelled';
    await doc.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'CANCEL_STOCK_COUNT',
        module: 'StockCounts',
        recordLabel: doc.countNumber,
        referenceNumber: doc.countNumber,
        previousValues: { status: prev },
        newValues: { status: 'cancelled' },
        outcome: 'success',
      },
      session
    );

    return doc.toObject();
  });
}
