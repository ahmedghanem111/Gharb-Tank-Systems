import type { FilterQuery } from 'mongoose';
import { ProductModel } from '../models/Product.model.js';
import { ReturnModel, type IReturn } from '../models/Return.model.js';
import { StockMovementModel } from '../models/StockMovement.model.js';
import { SupplierModel } from '../models/Supplier.model.js';
import { WarehouseModel } from '../models/Warehouse.model.js';
import { WarehouseLocationModel } from '../models/WarehouseLocation.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { nextDocumentNumber } from '../utils/documentNumber.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { runInTransaction } from '../utils/transaction.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { emitOperationalNotification } from './notification.service.js';
import { postStockTransaction, reverseStockTransaction } from './stockEngine.service.js';

export interface ReturnItemInput {
  productId: string;
  locationId: string;
  quantity: number;
  condition?: 'good' | 'damaged' | 'quarantined' | 'under_inspection' | 'rejected';
  restockApproved?: boolean;
  batchNumber?: string;
  expiryDate?: string;
  serialNumbers?: string[];
  notes?: string;
}

export async function listReturns(
  query: Record<string, unknown>,
  companyId: string,
  allowedWarehouseIds: string[] | null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['returnNumber', 'returnType', 'status', 'postedAt', 'createdAt'],
    'createdAt'
  );

  const filter: FilterQuery<IReturn> = { companyId };
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.returnType) filter.returnType = query.returnType;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [
      { returnNumber: { $regex: search, $options: 'i' } },
      { originalReference: { $regex: search, $options: 'i' } },
      { reason: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    ReturnModel.find(filter)
      .populate('warehouseId', 'code name nameAr')
      .populate('supplierId', 'code name nameAr')
      .populate('items.productId', 'sku name nameAr baseUnit trackingType')
      .populate('items.locationId', 'code fullPath')
      .populate('requestedBy', 'fullName email')
      .populate('inspectedBy', 'fullName email')
      .populate('approvedBy', 'fullName email')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    ReturnModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getReturnById(id: string, companyId: string) {
  const doc = await ReturnModel.findOne({ _id: id, companyId })
    .populate('warehouseId', 'code name nameAr')
    .populate('supplierId', 'code name nameAr')
    .populate('items.productId', 'sku name nameAr baseUnit trackingType')
    .populate('items.locationId', 'code fullPath')
    .lean();
  if (!doc) throw new NotFoundError('Return');
  return doc;
}

export async function createReturn(
  companyId: string,
  payload: {
    returnType: IReturn['returnType'];
    warehouseId: string;
    supplierId?: string;
    originalReference?: string;
    reason: string;
    notes?: string;
    items: ReturnItemInput[];
  },
  actor: AuditActor
) {
  const warehouse = await WarehouseModel.findOne({ _id: payload.warehouseId, companyId }).lean();
  if (!warehouse || warehouse.status !== 'active') {
    throw new BadRequestError('Invalid or inactive warehouse');
  }

  if (payload.returnType === 'supplier_return') {
    if (!payload.supplierId) {
      throw new BadRequestError('supplierId is required for supplier_return');
    }
    const supplier = await SupplierModel.findOne({ _id: payload.supplierId, companyId }).lean();
    if (!supplier || supplier.status !== 'active') {
      throw new BadRequestError('Invalid or inactive supplier');
    }
  } else if (payload.supplierId) {
    const supplier = await SupplierModel.findOne({ _id: payload.supplierId, companyId }).lean();
    if (!supplier) throw new NotFoundError('Supplier');
  }

  if (!payload.items.length) {
    throw new BadRequestError('Return document must include at least one item');
  }

  const productIds = [...new Set(payload.items.map((i) => String(i.productId)))];
  const products = await ProductModel.find({
    _id: { $in: productIds },
    companyId,
    status: 'active',
  }).lean();
  const productById = new Map(products.map((p) => [String(p._id), p]));

  for (const item of payload.items) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new BadRequestError('Returned quantity must be greater than 0');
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
      throw new BadRequestError(`WarehouseLocation '${item.locationId}' is invalid or blocked`);
    }
    if (prod.trackingType === 'serial' && item.serialNumbers?.length) {
      const normalized = item.serialNumbers.map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (new Set(normalized).size !== item.quantity) {
        throw new BadRequestError(
          `Product '${prod.sku}' requires unique serialNumbers matching quantity (${item.quantity})`
        );
      }
    }
  }

  return runInTransaction(async (session) => {
    const returnNumber = await nextDocumentNumber(companyId, 'return', session);
    const [created] = await ReturnModel.create(
      [
        {
          companyId,
          returnNumber,
          returnType: payload.returnType,
          warehouseId: payload.warehouseId,
          supplierId: payload.supplierId,
          originalReference: payload.originalReference,
          reason: payload.reason,
          notes: payload.notes ?? '',
          items: payload.items.map((item) => {
            const condition = item.condition ?? 'under_inspection';
            // Enforce rule: only inspected 'good' goods can carry restockApproved=true
            const restockApproved = condition === 'good' ? Boolean(item.restockApproved) : false;
            return {
              productId: item.productId,
              locationId: item.locationId,
              quantity: item.quantity,
              condition,
              restockApproved,
              batchNumber: item.batchNumber?.trim().toUpperCase(),
              expiryDate: item.expiryDate ? new Date(item.expiryDate) : undefined,
              serialNumbers: (item.serialNumbers ?? []).map((s) => s.trim().toUpperCase()),
              notes: item.notes ?? '',
            };
          }),
          status: 'draft',
          requestedBy: actor.userId,
        },
      ],
      { session }
    );

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'CREATE_RETURN',
        module: 'Returns',
        recordLabel: created.returnNumber,
        referenceNumber: created.returnNumber,
        newValues: { returnType: created.returnType, itemCount: created.items.length },
        outcome: 'success',
      },
      session
    );

    return created.toObject();
  });
}

export async function submitReturn(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const doc = await ReturnModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('Return');
    if (doc.status !== 'draft') {
      throw new ConflictError(`Cannot submit return in '${doc.status}' status`);
    }

    doc.status = 'submitted';
    await doc.save({ session });

    await emitOperationalNotification(
      {
        companyId,
        category: 'approval',
        title: 'Return Submitted for Inspection',
        titleAr: 'تم إرسال المرتجع للفحص',
        message: `Return ${doc.returnNumber} requires condition inspection`,
        messageAr: `المرتجع ${doc.returnNumber} يتطلب فحص الحالة`,
        actionLink: '/returns',
      },
      session
    );

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'SUBMIT_RETURN',
        module: 'Returns',
        recordLabel: doc.returnNumber,
        referenceNumber: doc.returnNumber,
        newValues: { status: 'submitted' },
        outcome: 'success',
      },
      session
    );

    return doc.toObject();
  });
}

export async function inspectReturn(
  id: string,
  companyId: string,
  itemsUpdate: Array<{
    itemId?: string;
    productId?: string;
    condition: 'good' | 'damaged' | 'quarantined' | 'under_inspection' | 'rejected';
    restockApproved: boolean;
    notes?: string;
  }>,
  actor: AuditActor
) {
  return runInTransaction(async (session) => {
    const doc = await ReturnModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('Return');
    if (!['draft', 'submitted', 'under_inspection'].includes(doc.status)) {
      throw new ConflictError(`Cannot inspect return in '${doc.status}' status`);
    }

    for (const upd of itemsUpdate) {
      const target = doc.items.find(
        (i) =>
          (upd.itemId && String((i as unknown as { _id: unknown })._id) === upd.itemId) ||
          (upd.productId && String(i.productId) === upd.productId)
      );
      if (!target) throw new NotFoundError('Return item');
      target.condition = upd.condition;
      target.restockApproved = upd.condition === 'good' ? upd.restockApproved : false;
      if (upd.notes !== undefined) target.notes = upd.notes;
    }

    doc.status = 'under_inspection';
    if (actor.userId) doc.inspectedBy = actor.userId as unknown as IReturn['inspectedBy'];
    await doc.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'INSPECT_RETURN',
        module: 'Returns',
        recordLabel: doc.returnNumber,
        referenceNumber: doc.returnNumber,
        newValues: { status: 'under_inspection' },
        outcome: 'success',
      },
      session
    );

    return doc.toObject();
  });
}

export async function decideReturn(
  id: string,
  companyId: string,
  decision: 'approved' | 'rejected',
  notes: string | undefined,
  actor: AuditActor
) {
  return runInTransaction(async (session) => {
    const doc = await ReturnModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('Return');
    if (!['submitted', 'under_inspection'].includes(doc.status)) {
      throw new ConflictError(`Cannot decide return in '${doc.status}' status`);
    }

    if (decision === 'approved') {
      const uninspected = doc.items.filter((i) => i.condition === 'under_inspection');
      if (uninspected.length > 0) {
        throw new ConflictError(
          `Cannot approve return: ${uninspected.length} item(s) are still under_inspection`
        );
      }
    }

    const prev = doc.status;
    doc.status = decision;
    if (notes) doc.notes = notes;
    if (actor.userId) doc.approvedBy = actor.userId as unknown as IReturn['approvedBy'];
    await doc.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: decision === 'approved' ? 'APPROVE_RETURN' : 'REJECT_RETURN',
        module: 'Returns',
        recordLabel: doc.returnNumber,
        referenceNumber: doc.returnNumber,
        previousValues: { status: prev },
        newValues: { status: doc.status },
        outcome: 'success',
      },
      session
    );

    return doc.toObject();
  });
}

export async function postReturn(
  id: string,
  companyId: string,
  idempotencyKey: string,
  actor: AuditActor
) {
  const replay = await ReturnModel.findOne({
    companyId,
    idempotencyKey,
    status: 'posted',
  }).lean();
  if (replay) {
    return { idempotentReplay: true, returnDoc: replay, movements: [], nonRestockedLines: 0 };
  }

  return runInTransaction(
    async (session) => {
      const doc = await ReturnModel.findOne({ _id: id, companyId }).session(session);
      if (!doc) throw new NotFoundError('Return');

      if (doc.status === 'posted') {
        if (doc.idempotencyKey === idempotencyKey) {
          return { idempotentReplay: true, returnDoc: doc.toObject(), movements: [], nonRestockedLines: 0 };
        }
        throw new ConflictError(`Return '${doc.returnNumber}' is already posted`);
      }

      if (doc.status !== 'approved') {
        throw new ConflictError('Return must be approved before posting stock impact');
      }

      const movements = [];
      let skippedDamagedCount = 0;

      for (let i = 0; i < doc.items.length; i++) {
        const item = doc.items[i];

        if (doc.returnType === 'supplier_return') {
          if (item.condition === 'rejected') {
            skippedDamagedCount++;
            continue;
          }
          const res = await postStockTransaction(
            {
              companyId,
              productId: String(item.productId),
              warehouseId: String(doc.warehouseId),
              locationId: String(item.locationId),
              type: 'adjustment_out',
              direction: 'outbound',
              quantity: item.quantity,
              referenceNumber: doc.returnNumber,
              referenceType: 'return',
              referenceId: String(doc._id),
              idempotencyKey: `${idempotencyKey}:item:${i}`,
              batchNumber: item.batchNumber,
              serialNumbers: item.serialNumbers,
              notes: `Supplier return (${item.condition}): ${doc.reason}`,
            },
            actor,
            session
          );
          movements.push(res.movement);
        } else {
          if (item.condition !== 'good' || !item.restockApproved) {
            skippedDamagedCount++;
            continue;
          }
          const res = await postStockTransaction(
            {
              companyId,
              productId: String(item.productId),
              warehouseId: String(doc.warehouseId),
              locationId: String(item.locationId),
              type: 'return_restock',
              direction: 'inbound',
              quantity: item.quantity,
              referenceNumber: doc.returnNumber,
              referenceType: 'return',
              referenceId: String(doc._id),
              idempotencyKey: `${idempotencyKey}:item:${i}`,
              batchNumber: item.batchNumber,
              expiryDate: item.expiryDate ? item.expiryDate.toISOString() : undefined,
              serialNumbers: item.serialNumbers,
              notes: `${doc.returnType} restocked (good condition): ${doc.reason}`,
            },
            actor,
            session
          );
          movements.push(res.movement);
        }
      }

      doc.status = 'posted';
      doc.idempotencyKey = idempotencyKey;
      doc.postedAt = new Date();
      await doc.save({ session });

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'POST_RETURN',
          module: 'Returns',
          recordLabel: doc.returnNumber,
          referenceNumber: doc.returnNumber,
          newValues: {
            status: 'posted',
            postedMovements: movements.length,
            nonRestockedLines: skippedDamagedCount,
          },
          outcome: 'success',
        },
        session
      );

      return {
        idempotentReplay: false,
        returnDoc: doc.toObject(),
        movements,
        nonRestockedLines: skippedDamagedCount,
      };
    },
    { requireTransaction: true }
  );
}

export async function reversePostedReturn(
  id: string,
  companyId: string,
  idempotencyKey: string,
  reason: string,
  actor: AuditActor
) {
  const replay = await ReturnModel.findOne({
    companyId,
    reverseIdempotencyKey: idempotencyKey,
    status: 'reversed',
  }).lean();
  if (replay) return { idempotentReplay: true, returnDoc: replay, reversals: [] };

  return runInTransaction(
    async (session) => {
      const doc = await ReturnModel.findOne({ _id: id, companyId }).session(session);
      if (!doc) throw new NotFoundError('Return');
      if (doc.status === 'reversed') {
        if (doc.reverseIdempotencyKey === idempotencyKey) {
          return { idempotentReplay: true, returnDoc: doc.toObject(), reversals: [] };
        }
        throw new ConflictError(`Return '${doc.returnNumber}' has already been reversed`);
      }
      if (doc.status !== 'posted') {
        throw new ConflictError('Only posted Returns can be reversed');
      }

      const movements = await StockMovementModel.find({
        companyId,
        referenceType: 'return',
        referenceId: doc._id,
        type: { $in: ['return_restock', 'adjustment_out'] },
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
          action: 'REVERSE_RETURN',
          module: 'Returns',
          recordLabel: doc.returnNumber,
          referenceNumber: doc.returnNumber,
          newValues: { reason, reversalsCount: reversals.length },
          outcome: 'success',
        },
        session
      );

      return { idempotentReplay: false, returnDoc: doc.toObject(), reversals };
    },
    { requireTransaction: true }
  );
}

export async function cancelReturn(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const doc = await ReturnModel.findOne({ _id: id, companyId }).session(session);
    if (!doc) throw new NotFoundError('Return');
    if (['posted', 'reversed'].includes(doc.status)) {
      throw new ConflictError(`Cannot cancel a return in '${doc.status}' status`);
    }
    if (doc.status === 'cancelled') return doc.toObject();

    const prev = doc.status;
    doc.status = 'cancelled';
    await doc.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'CANCEL_RETURN',
        module: 'Returns',
        recordLabel: doc.returnNumber,
        referenceNumber: doc.returnNumber,
        previousValues: { status: prev },
        newValues: { status: 'cancelled' },
        outcome: 'success',
      },
      session
    );

    return doc.toObject();
  });
}
