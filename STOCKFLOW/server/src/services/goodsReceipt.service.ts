import type { FilterQuery } from 'mongoose';
import { GoodsReceiptModel, type IGoodsReceipt } from '../models/GoodsReceipt.model.js';
import { ProductModel } from '../models/Product.model.js';
import { PurchaseOrderModel } from '../models/PurchaseOrder.model.js';
import { StoreSettingsModel } from '../models/StoreSettings.model.js';
import { SupplierModel } from '../models/Supplier.model.js';
import { WarehouseModel } from '../models/Warehouse.model.js';
import { WarehouseLocationModel } from '../models/WarehouseLocation.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { nextDocumentNumber } from '../utils/documentNumber.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { runInTransaction } from '../utils/transaction.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { emitOperationalNotification } from './notification.service.js';
import { postStockTransaction } from './stockEngine.service.js';

export interface GoodsReceiptItemInput {
  purchaseOrderItemId?: string;
  productId: string;
  locationId: string;
  orderedQty?: number;
  receivedQty: number;
  acceptedQty?: number;
  rejectedQty?: number;
  damagedQty?: number;
  unitCost: number;
  batchNumber?: string;
  expiryDate?: string;
  serialNumbers?: string[];
  inspectionStatus?: 'pending' | 'passed' | 'failed';
  notes?: string;
}

export async function listGoodsReceipts(
  query: Record<string, unknown>,
  companyId: string,
  allowedWarehouseIds: string[] | null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['receiptNumber', 'receivedDate', 'status', 'postedAt', 'createdAt'],
    'createdAt'
  );

  const filter: FilterQuery<IGoodsReceipt> = { companyId };
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.purchaseOrderId) filter.purchaseOrderId = query.purchaseOrderId;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [{ receiptNumber: { $regex: search, $options: 'i' } }];
  }

  const [items, total] = await Promise.all([
    GoodsReceiptModel.find(filter)
      .populate('supplierId', 'code name nameAr')
      .populate('warehouseId', 'code name nameAr')
      .populate('purchaseOrderId', 'poNumber status')
      .populate('items.productId', 'sku name nameAr baseUnit trackingType')
      .populate('items.locationId', 'code fullPath')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    GoodsReceiptModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getGoodsReceiptById(id: string, companyId: string) {
  const grn = await GoodsReceiptModel.findOne({ _id: id, companyId })
    .populate('supplierId', 'code name nameAr')
    .populate('warehouseId', 'code name nameAr')
    .populate('purchaseOrderId', 'poNumber status items')
    .populate('items.productId', 'sku name nameAr baseUnit trackingType')
    .populate('items.locationId', 'code fullPath')
    .lean();
  if (!grn) throw new NotFoundError('GoodsReceipt');
  return grn;
}

export async function createGoodsReceipt(
  companyId: string,
  payload: {
    purchaseOrderId?: string;
    supplierId?: string;
    warehouseId: string;
    notes?: string;
    items: GoodsReceiptItemInput[];
  },
  actor: AuditActor
) {
  if (!payload.items.length) {
    throw new BadRequestError('GoodsReceipt must contain at least one item line');
  }

  let po = null;
  if (payload.purchaseOrderId) {
    po = await PurchaseOrderModel.findOne({
      _id: payload.purchaseOrderId,
      companyId,
    }).lean();
    if (!po) throw new NotFoundError('PurchaseOrder');
    if (!['approved', 'sent', 'partially_received'].includes(po.status)) {
      throw new ConflictError(`Cannot receive against PO in status '${po.status}'`);
    }
    if (String(po.warehouseId) !== String(payload.warehouseId)) {
      throw new BadRequestError('Receipt warehouse must match Purchase Order warehouse');
    }
    if (payload.supplierId && String(payload.supplierId) !== String(po.supplierId)) {
      throw new BadRequestError('Receipt supplier must match Purchase Order supplier');
    }
  }

  const effectiveSupplierId = payload.supplierId || (po ? String(po.supplierId) : undefined);
  if (!effectiveSupplierId) {
    throw new BadRequestError('supplierId is required for direct Goods Receipts');
  }

  const [supplier, warehouse, settings] = await Promise.all([
    SupplierModel.findOne({ _id: effectiveSupplierId, companyId }).lean(),
    WarehouseModel.findOne({ _id: payload.warehouseId, companyId }).lean(),
    StoreSettingsModel.findOne({ companyId }).lean(),
  ]);
  if (!supplier || supplier.status !== 'active') throw new BadRequestError('Invalid or inactive supplier');
  if (!warehouse || warehouse.status !== 'active') throw new BadRequestError('Invalid or inactive warehouse');
  const allowOverReceiving = settings?.allowOverReceiving ?? false;

  const productIds = [...new Set(payload.items.map((i) => String(i.productId)))];
  const products = await ProductModel.find({
    _id: { $in: productIds },
    companyId,
    status: 'active',
  }).lean();
  const productById = new Map(products.map((p) => [String(p._id), p]));

  for (const item of payload.items) {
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
      throw new BadRequestError('Invalid or blocked destination location');
    }

    const rejected = item.rejectedQty ?? 0;
    const damaged = item.damagedQty ?? 0;
    const accepted = item.acceptedQty ?? Math.max(0, item.receivedQty - rejected - damaged);
    if (accepted + rejected + damaged > item.receivedQty) {
      throw new BadRequestError('Accepted + rejected + damaged cannot exceed receivedQty');
    }

    if ((prod.trackingType === 'batch' || prod.trackingType === 'expiry') && accepted > 0) {
      if (!item.batchNumber?.trim()) {
        throw new BadRequestError(`Product '${prod.sku}' requires batchNumber`);
      }
      if (prod.trackingType === 'expiry' && !item.expiryDate) {
        throw new BadRequestError(`Product '${prod.sku}' requires expiryDate`);
      }
    }
    if (prod.trackingType === 'serial' && accepted > 0) {
      const serials = (item.serialNumbers ?? []).map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (new Set(serials).size !== accepted) {
        throw new BadRequestError(
          `Product '${prod.sku}' requires exact unique serialNumbers matching acceptedQty (${accepted})`
        );
      }
    }

    if (po) {
      const poItem = item.purchaseOrderItemId
        ? po.items.find(
            (pi) => String((pi as unknown as { _id: unknown })._id) === String(item.purchaseOrderItemId)
          )
        : po.items.find((pi) => String(pi.productId) === String(item.productId));
      if (!poItem || String(poItem.productId) !== String(item.productId)) {
        throw new BadRequestError(`Product '${prod.sku}' does not match any line on PO '${po.poNumber}'`);
      }
      const remaining = Math.max(0, poItem.orderedQty - poItem.receivedQty);
      if (!allowOverReceiving && item.receivedQty > remaining) {
        throw new ConflictError(
          `Over-receiving rejected for PO '${po.poNumber}': remaining (${remaining}), attempted (${item.receivedQty})`
        );
      }
    }
  }

  return runInTransaction(async (session) => {
    const receiptNumber = await nextDocumentNumber(companyId, 'goods_receipt', session);
    const items = payload.items.map((i) => {
      const rejected = i.rejectedQty ?? 0;
      const damaged = i.damagedQty ?? 0;
      const accepted = i.acceptedQty ?? Math.max(0, i.receivedQty - rejected - damaged);
      const poLine = po
        ? i.purchaseOrderItemId
          ? po.items.find(
              (pi) => String((pi as unknown as { _id: unknown })._id) === String(i.purchaseOrderItemId)
            )
          : po.items.find((pi) => String(pi.productId) === String(i.productId))
        : undefined;
      const ordered = i.orderedQty ?? (poLine ? Math.max(0, poLine.orderedQty - poLine.receivedQty) : i.receivedQty);
      return {
        purchaseOrderItemId: i.purchaseOrderItemId ?? (poLine as unknown as { _id?: unknown })?._id,
        productId: i.productId,
        locationId: i.locationId,
        orderedQty: ordered,
        receivedQty: i.receivedQty,
        acceptedQty: accepted,
        rejectedQty: rejected,
        damagedQty: damaged,
        shortageQty: Math.max(0, ordered - i.receivedQty),
        overageQty: Math.max(0, i.receivedQty - ordered),
        unitCost: i.unitCost,
        batchNumber: i.batchNumber?.trim().toUpperCase(),
        expiryDate: i.expiryDate ? new Date(i.expiryDate) : undefined,
        serialNumbers: (i.serialNumbers ?? []).map((s) => s.trim().toUpperCase()),
        inspectionStatus: i.inspectionStatus ?? 'pending',
        notes: i.notes ?? '',
      };
    });

    const [created] = await GoodsReceiptModel.create(
      [
        {
          companyId,
          receiptNumber,
          purchaseOrderId: payload.purchaseOrderId,
          supplierId: effectiveSupplierId,
          warehouseId: payload.warehouseId,
          receivedDate: new Date(),
          items,
          notes: payload.notes ?? '',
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
        action: 'CREATE_GOODS_RECEIPT',
        module: 'GoodsReceiving',
        recordLabel: receiptNumber,
        referenceNumber: receiptNumber,
        outcome: 'success',
      },
      session
    );

    return created.toObject();
  });
}

export async function inspectGoodsReceipt(
  id: string,
  companyId: string,
  payload: {
    items?: Array<{
      itemId: string;
      acceptedQty: number;
      rejectedQty: number;
      damagedQty: number;
      inspectionStatus: 'passed' | 'failed';
    }>;
    notes?: string;
  },
  actor: AuditActor
) {
  return runInTransaction(async (session) => {
    const grn = await GoodsReceiptModel.findOne({ _id: id, companyId }).session(session);
    if (!grn) throw new NotFoundError('GoodsReceipt');
    if (!['draft', 'submitted', 'receiving', 'inspection'].includes(grn.status)) {
      throw new ConflictError(`Cannot inspect receipt in status '${grn.status}'`);
    }

    if (payload.items) {
      for (const upd of payload.items) {
        const target = grn.items.find(
          (i) => String((i as unknown as { _id: unknown })._id) === upd.itemId
        );
        if (!target) throw new BadRequestError(`Receipt item '${upd.itemId}' not found`);
        if (upd.acceptedQty + upd.rejectedQty + upd.damagedQty > target.receivedQty) {
          throw new BadRequestError('Accepted + rejected + damaged cannot exceed receivedQty');
        }
        if (upd.inspectionStatus === 'failed' && upd.acceptedQty > 0) {
          throw new BadRequestError('Failed inspection item cannot have acceptedQty > 0');
        }
        target.acceptedQty = upd.acceptedQty;
        target.rejectedQty = upd.rejectedQty;
        target.damagedQty = upd.damagedQty;
        target.inspectionStatus = upd.inspectionStatus;
      }
    } else {
      for (const item of grn.items) {
        if (item.inspectionStatus === 'pending') {
          item.inspectionStatus = 'passed';
        }
      }
    }

    if (payload.notes !== undefined) grn.notes = payload.notes;
    grn.status = 'approved';
    grn.inspectedBy = actor.userId as unknown as typeof grn.inspectedBy;
    await grn.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'APPROVE_GOODS_RECEIPT_INSPECTION',
        module: 'GoodsReceiving',
        recordLabel: grn.receiptNumber,
        referenceNumber: grn.receiptNumber,
        outcome: 'success',
      },
      session
    );
    return grn.toObject();
  });
}

export async function postGoodsReceipt(
  id: string,
  companyId: string,
  idempotencyKey: string,
  actor: AuditActor
) {
  const replay = await GoodsReceiptModel.findOne({
    companyId,
    idempotencyKey,
    status: 'posted',
  }).lean();
  if (replay) {
    return { idempotentReplay: true, receipt: replay };
  }

  return runInTransaction(
    async (session) => {
      const grn = await GoodsReceiptModel.findOne({ _id: id, companyId }).session(session);
      if (!grn) throw new NotFoundError('GoodsReceipt');

      if (grn.status === 'posted') {
        if (grn.idempotencyKey === idempotencyKey) {
          return { idempotentReplay: true, receipt: grn.toObject() };
        }
        throw new ConflictError(`GoodsReceipt '${grn.receiptNumber}' is already posted`);
      }
      if (grn.status === 'cancelled') {
        throw new ConflictError('Cannot post a cancelled GoodsReceipt');
      }
      if (grn.status !== 'approved') {
        throw new ConflictError(
          `GoodsReceipt must complete inspection & approval before posting (current: '${grn.status}')`
        );
      }

      const settings = await StoreSettingsModel.findOne({ companyId }).session(session).lean();
      const allowOverReceiving = settings?.allowOverReceiving ?? false;

      let po = null;
      if (grn.purchaseOrderId) {
        po = await PurchaseOrderModel.findOne({
          _id: grn.purchaseOrderId,
          companyId,
        }).session(session);
        if (!po) throw new NotFoundError('PurchaseOrder');
        if (['cancelled', 'closed', 'completed'].includes(po.status)) {
          throw new ConflictError(`Cannot post receipt against PO in status '${po.status}'`);
        }
      }

      const movements = [];
      for (let idx = 0; idx < grn.items.length; idx++) {
        const item = grn.items[idx];
        const qtyToStock = item.inspectionStatus === 'failed' ? 0 : item.acceptedQty;

        if (po) {
          const poItem = item.purchaseOrderItemId
            ? po.items.find(
                (pi) => String((pi as unknown as { _id: unknown })._id) === String(item.purchaseOrderItemId)
              )
            : po.items.find((pi) => String(pi.productId) === String(item.productId));
          if (!poItem) {
            throw new BadRequestError(`Product in receipt does not belong to Purchase Order '${po.poNumber}'`);
          }
          const remaining = poItem.orderedQty - poItem.receivedQty;
          if (!allowOverReceiving && qtyToStock > remaining) {
            throw new ConflictError(
              `Over-receiving rejected for PO '${po.poNumber}': remaining receivable (${remaining}), attempted (${qtyToStock})`
            );
          }
          poItem.receivedQty += qtyToStock;
        }

        if (qtyToStock > 0) {
          const posted = await postStockTransaction(
            {
              companyId,
              productId: String(item.productId),
              warehouseId: String(grn.warehouseId),
              locationId: String(item.locationId),
              type: 'goods_receipt',
              direction: 'inbound',
              quantity: qtyToStock,
              unitCost: item.unitCost,
              referenceNumber: grn.receiptNumber,
              referenceType: 'goods_receipt',
              referenceId: String(grn._id),
              idempotencyKey: `${idempotencyKey}:item:${idx}`,
              batchNumber: item.batchNumber,
              expiryDate: item.expiryDate ? item.expiryDate.toISOString() : undefined,
              serialNumbers: item.serialNumbers,
              notes: `Goods receipt posted${po ? ` against ${po.poNumber}` : ''}`,
            },
            actor,
            session
          );
          movements.push(posted.movement);
        }
      }

      if (po) {
        const allComplete = po.items.every((pi) => pi.receivedQty >= pi.orderedQty);
        const anyReceived = po.items.some((pi) => pi.receivedQty > 0);
        po.status = allComplete ? 'completed' : anyReceived ? 'partially_received' : po.status;
        await po.save({ session });
      }

      grn.status = 'posted';
      grn.idempotencyKey = idempotencyKey;
      grn.postedAt = new Date();
      grn.postedBy = actor.userId as unknown as typeof grn.postedBy;
      await grn.save({ session });

      await emitOperationalNotification(
        {
          companyId,
          category: 'purchase_order',
          title: `Goods Receipt ${grn.receiptNumber} posted`,
          titleAr: `تم ترحيل سند الاستلام ${grn.receiptNumber}`,
          message: `Received ${grn.items.length} line item(s) into warehouse inventory.`,
          messageAr: `تم استلام وترحيل ${grn.items.length} صنف إلى المخزون.`,
          actionLink: '/goods-receiving',
        },
        session
      );

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'POST_GOODS_RECEIPT',
          module: 'GoodsReceiving',
          recordLabel: grn.receiptNumber,
          referenceNumber: po ? po.poNumber : grn.receiptNumber,
          newValues: { movementsCount: movements.length, poStatus: po?.status },
          outcome: 'success',
        },
        session
      );

      return { idempotentReplay: false, receipt: grn.toObject(), movements };
    },
    { requireTransaction: true }
  );
}

export async function cancelGoodsReceipt(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const grn = await GoodsReceiptModel.findOne({ _id: id, companyId }).session(session);
    if (!grn) throw new NotFoundError('GoodsReceipt');
    if (grn.status === 'posted') {
      throw new ConflictError('Posted GoodsReceipt cannot be cancelled; use Stock Engine reversal');
    }
    if (grn.status === 'cancelled') {
      throw new ConflictError('GoodsReceipt is already cancelled');
    }

    grn.status = 'cancelled';
    await grn.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'CANCEL_GOODS_RECEIPT',
        module: 'GoodsReceiving',
        recordLabel: grn.receiptNumber,
        referenceNumber: grn.receiptNumber,
        outcome: 'success',
      },
      session
    );
    return grn.toObject();
  });
}
