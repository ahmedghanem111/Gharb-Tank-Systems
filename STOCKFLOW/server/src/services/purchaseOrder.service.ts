import type { FilterQuery } from 'mongoose';
import { ProductModel } from '../models/Product.model.js';
import { PurchaseOrderModel, type IPurchaseOrder } from '../models/PurchaseOrder.model.js';
import { StoreSettingsModel } from '../models/StoreSettings.model.js';
import { SupplierModel } from '../models/Supplier.model.js';
import { WarehouseModel } from '../models/Warehouse.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { nextDocumentNumber } from '../utils/documentNumber.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { runInTransaction } from '../utils/transaction.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { emitOperationalNotification } from './notification.service.js';

export interface POItemInput {
  productId: string;
  orderedQty: number;
  unitPrice: number;
  taxRate?: number;
  discountAmount?: number;
}

function calculatePoItemsAndTotal(items: POItemInput[]) {
  let totalAmount = 0;
  const computed = items.map((item) => {
    const base = item.orderedQty * item.unitPrice;
    const discount = item.discountAmount ?? 0;
    if (discount > base) {
      throw new BadRequestError('Discount amount cannot exceed line subtotal');
    }
    const taxable = Math.max(0, base - discount);
    const tax = taxable * ((item.taxRate ?? 0) / 100);
    const lineTotal = Math.round((taxable + tax) * 100) / 100;
    totalAmount += lineTotal;
    return {
      productId: item.productId,
      orderedQty: item.orderedQty,
      receivedQty: 0,
      unitPrice: item.unitPrice,
      taxRate: item.taxRate ?? 0,
      discountAmount: discount,
      lineTotal,
    };
  });
  return { computed, totalAmount: Math.round(totalAmount * 100) / 100 };
}

async function validatePoProducts(companyId: string, items: POItemInput[]) {
  if (!items.length) {
    throw new BadRequestError('Purchase order must contain at least one item line');
  }
  const uniqueIds = [...new Set(items.map((i) => String(i.productId)))];
  if (uniqueIds.length !== items.length) {
    throw new BadRequestError('Duplicate product lines in the same Purchase Order are not allowed');
  }
  const products = await ProductModel.find({
    _id: { $in: uniqueIds },
    companyId,
    status: 'active',
  }).lean();
  if (products.length !== uniqueIds.length) {
    throw new BadRequestError('One or more products are invalid, inactive, or outside company scope');
  }
}

export async function listPurchaseOrders(
  query: Record<string, unknown>,
  companyId: string,
  allowedWarehouseIds: string[] | null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['poNumber', 'orderDate', 'expectedDeliveryDate', 'totalAmount', 'status', 'createdAt'],
    'createdAt'
  );

  const filter: FilterQuery<IPurchaseOrder> = { companyId };
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.supplierId) filter.supplierId = query.supplierId;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [{ poNumber: { $regex: search, $options: 'i' } }];
  }

  const [items, total] = await Promise.all([
    PurchaseOrderModel.find(filter)
      .populate('supplierId', 'code name nameAr')
      .populate('warehouseId', 'code name nameAr')
      .populate('items.productId', 'sku name nameAr baseUnit')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    PurchaseOrderModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getPurchaseOrderById(id: string, companyId: string) {
  const po = await PurchaseOrderModel.findOne({ _id: id, companyId })
    .populate('supplierId', 'code name nameAr contactPerson email phone')
    .populate('warehouseId', 'code name nameAr')
    .populate('items.productId', 'sku name nameAr baseUnit trackingType')
    .lean();
  if (!po) throw new NotFoundError('PurchaseOrder');
  return {
    ...po,
    items: (po.items ?? []).map((item) => ({
      ...item,
      remainingQty: Math.max(0, item.orderedQty - item.receivedQty),
    })),
  };
}

export async function createPurchaseOrder(
  companyId: string,
  payload: {
    supplierId: string;
    warehouseId: string;
    expectedDeliveryDate?: string;
    notes?: string;
    items: POItemInput[];
  },
  actor: AuditActor
) {
  const [supplier, warehouse] = await Promise.all([
    SupplierModel.findOne({ _id: payload.supplierId, companyId }).lean(),
    WarehouseModel.findOne({ _id: payload.warehouseId, companyId }).lean(),
  ]);
  if (!supplier || supplier.status !== 'active') throw new BadRequestError('Invalid or inactive supplier');
  if (!warehouse || warehouse.status !== 'active') throw new BadRequestError('Invalid or inactive warehouse');

  await validatePoProducts(companyId, payload.items);
  const { computed, totalAmount } = calculatePoItemsAndTotal(payload.items);

  return runInTransaction(async (session) => {
    const poNumber = await nextDocumentNumber(companyId, 'purchase_order', session);
    const [created] = await PurchaseOrderModel.create(
      [
        {
          companyId,
          poNumber,
          supplierId: payload.supplierId,
          warehouseId: payload.warehouseId,
          orderDate: new Date(),
          expectedDeliveryDate: payload.expectedDeliveryDate
            ? new Date(payload.expectedDeliveryDate)
            : undefined,
          items: computed,
          totalAmount,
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
        action: 'CREATE_PURCHASE_ORDER',
        module: 'PurchaseOrders',
        recordLabel: poNumber,
        referenceNumber: poNumber,
        newValues: { totalAmount, itemCount: computed.length },
        outcome: 'success',
      },
      session
    );

    return created.toObject();
  });
}

export async function updatePurchaseOrderDraft(
  id: string,
  companyId: string,
  payload: {
    supplierId?: string;
    warehouseId?: string;
    expectedDeliveryDate?: string;
    notes?: string;
    items?: POItemInput[];
  },
  actor: AuditActor
) {
  if (payload.supplierId) {
    const supplier = await SupplierModel.findOne({ _id: payload.supplierId, companyId }).lean();
    if (!supplier || supplier.status !== 'active') {
      throw new BadRequestError('Invalid or inactive supplier');
    }
  }
  if (payload.warehouseId) {
    const warehouse = await WarehouseModel.findOne({ _id: payload.warehouseId, companyId }).lean();
    if (!warehouse || warehouse.status !== 'active') {
      throw new BadRequestError('Invalid or inactive warehouse');
    }
  }
  if (payload.items) {
    await validatePoProducts(companyId, payload.items);
  }

  return runInTransaction(async (session) => {
    const po = await PurchaseOrderModel.findOne({ _id: id, companyId }).session(session);
    if (!po) throw new NotFoundError('PurchaseOrder');
    if (po.status !== 'draft') {
      throw new ConflictError(`Only draft purchase orders can be edited (current: '${po.status}')`);
    }

    const previousValues = {
      supplierId: String(po.supplierId),
      warehouseId: String(po.warehouseId),
      totalAmount: po.totalAmount,
      itemCount: po.items.length,
    };

    if (payload.supplierId) po.supplierId = payload.supplierId as unknown as typeof po.supplierId;
    if (payload.warehouseId) po.warehouseId = payload.warehouseId as unknown as typeof po.warehouseId;
    if (payload.expectedDeliveryDate !== undefined) {
      po.expectedDeliveryDate = payload.expectedDeliveryDate
        ? new Date(payload.expectedDeliveryDate)
        : undefined;
    }
    if (payload.notes !== undefined) po.notes = payload.notes;
    if (payload.items) {
      const { computed, totalAmount } = calculatePoItemsAndTotal(payload.items);
      po.items = computed as unknown as typeof po.items;
      po.totalAmount = totalAmount;
    }

    await po.save({ session });
    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'UPDATE_PURCHASE_ORDER',
        module: 'PurchaseOrders',
        recordLabel: po.poNumber,
        referenceNumber: po.poNumber,
        previousValues,
        newValues: {
          supplierId: String(po.supplierId),
          warehouseId: String(po.warehouseId),
          totalAmount: po.totalAmount,
          itemCount: po.items.length,
        },
        outcome: 'success',
      },
      session
    );
    return po.toObject();
  });
}

export async function submitPurchaseOrder(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const po = await PurchaseOrderModel.findOne({ _id: id, companyId }).session(session);
    if (!po) throw new NotFoundError('PurchaseOrder');
    if (po.status !== 'draft') {
      throw new ConflictError(`Cannot submit PO from status '${po.status}'`);
    }

    const settings = await StoreSettingsModel.findOne({ companyId }).session(session).lean();
    const requireApproval = settings?.requirePoApproval ?? true;

    po.status = requireApproval ? 'pending_approval' : 'approved';
    await po.save({ session });

    if (po.status === 'pending_approval') {
      await emitOperationalNotification(
        {
          companyId,
          category: 'approval',
          title: `Purchase Order ${po.poNumber} pending approval`,
          titleAr: `أمر الشراء ${po.poNumber} بانتظار الاعتماد`,
          message: `Total amount: ${po.totalAmount}. Submitted for approval.`,
          messageAr: `الإجمالي: ${po.totalAmount}. تم رفعه للاعتماد.`,
          actionLink: '/purchase-orders',
        },
        session
      );
    }

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'SUBMIT_PURCHASE_ORDER',
        module: 'PurchaseOrders',
        recordLabel: po.poNumber,
        referenceNumber: po.poNumber,
        newValues: { status: po.status },
        outcome: 'success',
      },
      session
    );
    return po.toObject();
  });
}

export async function approvePurchaseOrder(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const po = await PurchaseOrderModel.findOne({ _id: id, companyId }).session(session);
    if (!po) throw new NotFoundError('PurchaseOrder');
    if (!['draft', 'pending_approval'].includes(po.status)) {
      throw new ConflictError(`Cannot approve PO from status '${po.status}'`);
    }

    const prev = po.status;
    po.status = 'approved';
    po.approvedBy = actor.userId as unknown as typeof po.approvedBy;
    await po.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'APPROVE_PURCHASE_ORDER',
        module: 'PurchaseOrders',
        recordLabel: po.poNumber,
        referenceNumber: po.poNumber,
        previousValues: { status: prev },
        newValues: { status: 'approved' },
        outcome: 'success',
      },
      session
    );
    return po.toObject();
  });
}

export async function cancelPurchaseOrder(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const po = await PurchaseOrderModel.findOne({ _id: id, companyId }).session(session);
    if (!po) throw new NotFoundError('PurchaseOrder');
    if (
      ['partially_received', 'received', 'completed', 'closed', 'cancelled'].includes(po.status)
    ) {
      throw new ConflictError(`Cannot cancel PO in status '${po.status}'`);
    }

    const prev = po.status;
    po.status = 'cancelled';
    await po.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'CANCEL_PURCHASE_ORDER',
        module: 'PurchaseOrders',
        recordLabel: po.poNumber,
        referenceNumber: po.poNumber,
        previousValues: { status: prev },
        newValues: { status: 'cancelled' },
        outcome: 'success',
      },
      session
    );
    return po.toObject();
  });
}
