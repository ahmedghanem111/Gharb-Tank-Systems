import type { FilterQuery } from 'mongoose';
import { ProductModel } from '../models/Product.model.js';
import { StockBalanceModel } from '../models/StockBalance.model.js';
import { StockMovementModel } from '../models/StockMovement.model.js';
import { StockReservationModel } from '../models/StockReservation.model.js';
import { StockTransferModel, type IStockTransfer } from '../models/StockTransfer.model.js';
import { StoreSettingsModel } from '../models/StoreSettings.model.js';
import { WarehouseModel } from '../models/Warehouse.model.js';
import { WarehouseLocationModel } from '../models/WarehouseLocation.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { nextDocumentNumber } from '../utils/documentNumber.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { runInTransaction } from '../utils/transaction.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { emitOperationalNotification } from './notification.service.js';
import { adjustPendingCounters } from './stockBalance.service.js';
import { postStockTransaction, reverseStockTransaction } from './stockEngine.service.js';
import { releaseReservation, reserveStock } from './stockReservation.service.js';

export async function listStockTransfers(
  query: Record<string, unknown>,
  companyId: string,
  allowedWarehouseIds: string[] | null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['transferNumber', 'transferDate', 'status', 'createdAt'],
    'createdAt'
  );

  const filter: FilterQuery<IStockTransfer> = { companyId };
  if (allowedWarehouseIds !== null) {
    filter.$or = [
      { sourceWarehouseId: { $in: allowedWarehouseIds } },
      { destinationWarehouseId: { $in: allowedWarehouseIds } },
    ];
  }
  if (query.sourceWarehouseId) filter.sourceWarehouseId = query.sourceWarehouseId;
  if (query.destinationWarehouseId) filter.destinationWarehouseId = query.destinationWarehouseId;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.transferNumber = { $regex: search, $options: 'i' };
  }

  const [items, total] = await Promise.all([
    StockTransferModel.find(filter)
      .populate('sourceWarehouseId', 'code name nameAr')
      .populate('destinationWarehouseId', 'code name nameAr')
      .populate('items.productId', 'sku name nameAr baseUnit trackingType')
      .populate('items.sourceLocationId', 'code fullPath')
      .populate('items.destinationLocationId', 'code fullPath')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    StockTransferModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getStockTransferById(id: string, companyId: string) {
  const doc = await StockTransferModel.findOne({ _id: id, companyId })
    .populate('sourceWarehouseId', 'code name nameAr')
    .populate('destinationWarehouseId', 'code name nameAr')
    .populate('items.productId', 'sku name nameAr baseUnit trackingType')
    .populate('items.sourceLocationId', 'code fullPath')
    .populate('items.destinationLocationId', 'code fullPath')
    .lean();
  if (!doc) throw new NotFoundError('StockTransfer');
  return doc;
}

export async function createStockTransfer(
  companyId: string,
  payload: {
    sourceWarehouseId: string;
    destinationWarehouseId: string;
    expectedArrival?: string;
    notes?: string;
    items: Array<{
      productId: string;
      sourceLocationId: string;
      destinationLocationId: string;
      requestedQty: number;
      batchNumber?: string;
      serialNumbers?: string[];
    }>;
  },
  actor: AuditActor
) {
  if (!payload.items.length) {
    throw new BadRequestError('StockTransfer must contain at least one item line');
  }
  if (payload.sourceWarehouseId === payload.destinationWarehouseId) {
    throw new BadRequestError('Source and destination warehouses must be different');
  }

  const [srcWh, dstWh, settings] = await Promise.all([
    WarehouseModel.findOne({ _id: payload.sourceWarehouseId, companyId }).lean(),
    WarehouseModel.findOne({ _id: payload.destinationWarehouseId, companyId }).lean(),
    StoreSettingsModel.findOne({ companyId }).lean(),
  ]);
  if (!srcWh || srcWh.status !== 'active') {
    throw new BadRequestError('Invalid or inactive source warehouse');
  }
  if (!dstWh || dstWh.status !== 'active') {
    throw new BadRequestError('Invalid or inactive destination warehouse');
  }
  const allowNegative = settings?.allowNegativeStock ?? false;

  const productIds = [...new Set(payload.items.map((i) => String(i.productId)))];
  const products = await ProductModel.find({
    _id: { $in: productIds },
    companyId,
    status: 'active',
  }).lean();
  const productById = new Map(products.map((p) => [String(p._id), p]));

  for (const item of payload.items) {
    if (!Number.isFinite(item.requestedQty) || item.requestedQty <= 0) {
      throw new BadRequestError('requestedQty must be greater than 0');
    }
    const prod = productById.get(String(item.productId));
    if (!prod) {
      throw new BadRequestError('One or more products are invalid, inactive, or outside company scope');
    }

    const [srcLoc, dstLoc, srcBalance] = await Promise.all([
      WarehouseLocationModel.findOne({
        _id: item.sourceLocationId,
        companyId,
        warehouseId: payload.sourceWarehouseId,
      }).lean(),
      WarehouseLocationModel.findOne({
        _id: item.destinationLocationId,
        companyId,
        warehouseId: payload.destinationWarehouseId,
      }).lean(),
      StockBalanceModel.findOne({
        companyId,
        productId: item.productId,
        warehouseId: payload.sourceWarehouseId,
        locationId: item.sourceLocationId,
      }).lean(),
    ]);
    if (!srcLoc || srcLoc.status === 'blocked') {
      throw new BadRequestError('Invalid or blocked source location');
    }
    if (!dstLoc || dstLoc.status === 'blocked') {
      throw new BadRequestError('Invalid or blocked destination location');
    }
    if (!allowNegative) {
      const available = srcBalance ? Math.max(0, srcBalance.onHandQty - srcBalance.reservedQty) : 0;
      if (available < item.requestedQty) {
        throw new ConflictError(
          `Insufficient available source stock for '${prod.sku}' (${available} available, ${item.requestedQty} requested)`
        );
      }
    }
  }

  return runInTransaction(async (session) => {
    const transferNumber = await nextDocumentNumber(companyId, 'stock_transfer', session);
    const [created] = await StockTransferModel.create(
      [
        {
          companyId,
          transferNumber,
          sourceWarehouseId: payload.sourceWarehouseId,
          destinationWarehouseId: payload.destinationWarehouseId,
          requestedBy: actor.userId,
          items: payload.items.map((i) => ({
            productId: i.productId,
            sourceLocationId: i.sourceLocationId,
            destinationLocationId: i.destinationLocationId,
            requestedQty: i.requestedQty,
            dispatchedQty: 0,
            receivedQty: 0,
            inTransitQty: 0,
            batchNumber: i.batchNumber?.trim().toUpperCase(),
            serialNumbers: (i.serialNumbers ?? []).map((s) => s.trim().toUpperCase()),
          })),
          transferDate: new Date(),
          expectedArrival: payload.expectedArrival ? new Date(payload.expectedArrival) : undefined,
          notes: payload.notes ?? '',
          status: 'draft',
        },
      ],
      { session }
    );

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'CREATE_STOCK_TRANSFER',
        module: 'StockTransfers',
        recordLabel: transferNumber,
        referenceNumber: transferNumber,
        outcome: 'success',
      },
      session
    );

    return created.toObject();
  });
}

export async function submitStockTransfer(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const trf = await StockTransferModel.findOne({ _id: id, companyId }).session(session);
    if (!trf) throw new NotFoundError('StockTransfer');
    if (trf.status !== 'draft') {
      throw new ConflictError(`Cannot submit transfer in status '${trf.status}'`);
    }
    trf.status = 'pending_approval';
    await trf.save({ session });

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'SUBMIT_STOCK_TRANSFER',
        module: 'StockTransfers',
        recordLabel: trf.transferNumber,
        referenceNumber: trf.transferNumber,
        outcome: 'success',
      },
      session
    );
    return trf.toObject();
  });
}

export async function approveStockTransfer(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(
    async (session) => {
      const trf = await StockTransferModel.findOne({ _id: id, companyId }).session(session);
      if (!trf) throw new NotFoundError('StockTransfer');
      if (!['draft', 'pending_approval'].includes(trf.status)) {
        throw new ConflictError(`Cannot approve transfer in status '${trf.status}'`);
      }

      const settings = await StoreSettingsModel.findOne({ companyId }).session(session).lean();
      const autoReserve = settings?.autoReserveOnApproval ?? true;

      if (autoReserve) {
        for (let idx = 0; idx < trf.items.length; idx++) {
          const item = trf.items[idx];
          const rsv = await reserveStock(
            {
              companyId,
              productId: String(item.productId),
              warehouseId: String(trf.sourceWarehouseId),
              locationId: String(item.sourceLocationId),
              quantity: item.requestedQty,
              referenceType: 'stock_transfer',
              referenceNumber: trf.transferNumber,
              referenceId: String(trf._id),
              idempotencyKey: `trf-approve:${trf._id}:item:${idx}`,
              batchNumber: item.batchNumber,
              serialNumbers: item.serialNumbers,
            },
            actor,
            session
          );
          item.reservationId = rsv.reservation._id as unknown as typeof item.reservationId;
        }
      }

      trf.status = 'approved';
      trf.approvedBy = actor.userId as unknown as typeof trf.approvedBy;
      await trf.save({ session });

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'APPROVE_STOCK_TRANSFER',
          module: 'StockTransfers',
          recordLabel: trf.transferNumber,
          referenceNumber: trf.transferNumber,
          newValues: { autoReserved: autoReserve },
          outcome: 'success',
        },
        session
      );
      return trf.toObject();
    },
    { requireTransaction: true }
  );
}

export async function dispatchStockTransfer(
  id: string,
  companyId: string,
  idempotencyKey: string,
  actor: AuditActor
) {
  const replay = await StockTransferModel.findOne({
    companyId,
    idempotencyKey,
    status: { $in: ['in_transit', 'partially_received', 'received', 'closed'] },
  }).lean();
  if (replay) return { idempotentReplay: true, transfer: replay };

  return runInTransaction(
    async (session) => {
      const trf = await StockTransferModel.findOne({ _id: id, companyId }).session(session);
      if (!trf) throw new NotFoundError('StockTransfer');
      if (
        ['in_transit', 'partially_received', 'received', 'closed'].includes(trf.status) &&
        trf.idempotencyKey === idempotencyKey
      ) {
        return { idempotentReplay: true, transfer: trf.toObject() };
      }
      if (!['approved', 'picking'].includes(trf.status)) {
        throw new ConflictError(
          `Transfer must be approved before dispatch (current: '${trf.status}')`
        );
      }

      for (let idx = 0; idx < trf.items.length; idx++) {
        const item = trf.items[idx];
        if (item.reservationId) {
          const rsv = await StockReservationModel.findById(item.reservationId).session(session).lean();
          const relQty = rsv ? Math.min(rsv.remainingQty, item.requestedQty) : 0;
          if (relQty > 0) {
            await releaseReservation(
              {
                companyId,
                reservationId: String(item.reservationId),
                quantity: relQty,
                idempotencyKey: `${idempotencyKey}:rel:${idx}`,
                reason: `Dispatched via ${trf.transferNumber}`,
              },
              actor,
              session
            );
          }
        }

        await postStockTransaction(
          {
            companyId,
            productId: String(item.productId),
            warehouseId: String(trf.sourceWarehouseId),
            locationId: String(item.sourceLocationId),
            type: 'transfer_out',
            direction: 'outbound',
            quantity: item.requestedQty,
            referenceNumber: trf.transferNumber,
            referenceType: 'stock_transfer',
            referenceId: String(trf._id),
            idempotencyKey: `${idempotencyKey}:out:${idx}`,
            batchNumber: item.batchNumber,
            serialNumbers: item.serialNumbers,
            notes: `Dispatched to destination warehouse`,
          },
          actor,
          session
        );

        item.dispatchedQty = item.requestedQty;
        item.inTransitQty = item.requestedQty;

        // Track in-transit stock separately at destination location without making it available
        if (item.destinationLocationId) {
          await adjustPendingCounters({
            session,
            companyId,
            productId: String(item.productId),
            warehouseId: String(trf.destinationWarehouseId),
            locationId: String(item.destinationLocationId),
            inTransitDelta: item.requestedQty,
          });
        }
      }

      trf.status = 'in_transit';
      trf.idempotencyKey = idempotencyKey;
      await trf.save({ session });

      await emitOperationalNotification(
        {
          companyId,
          category: 'transfer',
          title: `Transfer ${trf.transferNumber} dispatched (In Transit)`,
          titleAr: `تم شحن التحويل ${trf.transferNumber} (في الطريق)`,
          message: `Stock deducted from source warehouse and marked In Transit.`,
          messageAr: `تم خصم الكمية من المستودع المصدر وتسجيلها في الطريق.`,
          actionLink: '/stock-transfers',
        },
        session
      );

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'DISPATCH_STOCK_TRANSFER',
          module: 'StockTransfers',
          recordLabel: trf.transferNumber,
          referenceNumber: trf.transferNumber,
          outcome: 'success',
        },
        session
      );

      return { idempotentReplay: false, transfer: trf.toObject() };
    },
    { requireTransaction: true }
  );
}

export async function receiveStockTransfer(
  id: string,
  companyId: string,
  payload: {
    idempotencyKey: string;
    items?: Array<{ itemId: string; receiveQty: number; destinationLocationId?: string }>;
  },
  actor: AuditActor
) {
  const preCheck = await StockTransferModel.findOne({
    _id: id,
    companyId,
    receiveIdempotencyKeys: payload.idempotencyKey,
  }).lean();
  if (preCheck) {
    return { idempotentReplay: true, transfer: preCheck };
  }

  return runInTransaction(
    async (session) => {
      const trf = await StockTransferModel.findOne({ _id: id, companyId }).session(session);
      if (!trf) throw new NotFoundError('StockTransfer');

      if ((trf.receiveIdempotencyKeys ?? []).includes(payload.idempotencyKey)) {
        return { idempotentReplay: true, transfer: trf.toObject() };
      }
      if (!['in_transit', 'partially_received'].includes(trf.status)) {
        throw new ConflictError(`Transfer cannot be received in status '${trf.status}'`);
      }

      const receiveMap = new Map((payload.items ?? []).map((i) => [i.itemId, i]));
      for (const overrideItem of payload.items ?? []) {
        const exists = trf.items.some(
          (i) => String((i as unknown as { _id: unknown })._id) === overrideItem.itemId
        );
        if (!exists) {
          throw new BadRequestError(`Transfer item '${overrideItem.itemId}' does not exist`);
        }
      }

      for (let idx = 0; idx < trf.items.length; idx++) {
        const item = trf.items[idx];
        const itemId = String((item as unknown as { _id: unknown })._id);
        const override = receiveMap.get(itemId);
        const qtyToReceive = override ? override.receiveQty : item.inTransitQty;

        if (qtyToReceive <= 0) continue;
        if (qtyToReceive > item.inTransitQty) {
          throw new ConflictError(
            `Cannot receive (${qtyToReceive}) more than in-transit quantity (${item.inTransitQty})`
          );
        }

        const dstLocId = String(override?.destinationLocationId ?? item.destinationLocationId);
        if (!dstLocId) throw new BadRequestError('Destination location is required to receive transfer');

        const dstLoc = await WarehouseLocationModel.findOne({
          _id: dstLocId,
          companyId,
          warehouseId: trf.destinationWarehouseId,
        })
          .session(session)
          .lean();
        if (!dstLoc || dstLoc.status === 'blocked') {
          throw new BadRequestError('Invalid or blocked destination location');
        }

        await postStockTransaction(
          {
            companyId,
            productId: String(item.productId),
            warehouseId: String(trf.destinationWarehouseId),
            locationId: dstLocId,
            type: 'transfer_in',
            direction: 'inbound',
            quantity: qtyToReceive,
            referenceNumber: trf.transferNumber,
            referenceType: 'stock_transfer',
            referenceId: String(trf._id),
            idempotencyKey: `${payload.idempotencyKey}:in:${idx}`,
            batchNumber: item.batchNumber,
            serialNumbers: item.serialNumbers,
            notes: `Transfer received at destination`,
          },
          actor,
          session
        );

        item.receivedQty += qtyToReceive;
        item.inTransitQty -= qtyToReceive;

        await adjustPendingCounters({
          session,
          companyId,
          productId: String(item.productId),
          warehouseId: String(trf.destinationWarehouseId),
          locationId: String(item.destinationLocationId ?? dstLocId),
          inTransitDelta: -qtyToReceive,
        });
      }

      const remainingInTransit = trf.items.reduce((sum, i) => sum + i.inTransitQty, 0);
      trf.status = remainingInTransit === 0 ? 'received' : 'partially_received';
      trf.receiveIdempotencyKeys = [...(trf.receiveIdempotencyKeys ?? []), payload.idempotencyKey];
      await trf.save({ session });

      await emitOperationalNotification(
        {
          companyId,
          category: 'transfer',
          title: `Transfer ${trf.transferNumber} ${trf.status === 'received' ? 'received' : 'partially received'}`,
          titleAr: `تم استلام التحويل ${trf.transferNumber} (${trf.status === 'received' ? 'بالكامل' : 'جزئياً'})`,
          message: `Destination inventory updated via Stock Ledger.`,
          messageAr: `تم تحديث مخزون المستودع المستلم عبر دفتر الحركات.`,
          actionLink: '/stock-transfers',
        },
        session
      );

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'RECEIVE_STOCK_TRANSFER',
          module: 'StockTransfers',
          recordLabel: trf.transferNumber,
          referenceNumber: trf.transferNumber,
          newValues: { status: trf.status, remainingInTransit },
          outcome: 'success',
        },
        session
      );

      return { idempotentReplay: false, transfer: trf.toObject() };
    },
    { requireTransaction: true }
  );
}

export async function closeTransferWithDiscrepancy(
  id: string,
  companyId: string,
  reason: string,
  actor: AuditActor
) {
  return runInTransaction(
    async (session) => {
      const trf = await StockTransferModel.findOne({ _id: id, companyId }).session(session);
      if (!trf) throw new NotFoundError('StockTransfer');
      if (!['in_transit', 'partially_received'].includes(trf.status)) {
        throw new ConflictError(`Cannot close discrepancy from status '${trf.status}'`);
      }

      let totalShortage = 0;
      for (const item of trf.items) {
        if (item.inTransitQty > 0) {
          totalShortage += item.inTransitQty;
          if (item.destinationLocationId) {
            await adjustPendingCounters({
              session,
              companyId,
              productId: String(item.productId),
              warehouseId: String(trf.destinationWarehouseId),
              locationId: String(item.destinationLocationId),
              inTransitDelta: -item.inTransitQty,
            });
          }
          item.inTransitQty = 0;
        }
      }

      trf.status = 'closed';
      trf.discrepancyNotes = reason;
      await trf.save({ session });

      await emitOperationalNotification(
        {
          companyId,
          category: 'discrepancy',
          title: `Transfer ${trf.transferNumber} closed with discrepancy (${totalShortage} short)`,
          titleAr: `إغلاق التحويل ${trf.transferNumber} مع فرق (${totalShortage} وحدة)`,
          message: reason,
          messageAr: reason,
          actionLink: '/stock-transfers',
        },
        session
      );

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'CLOSE_TRANSFER_DISCREPANCY',
          module: 'StockTransfers',
          recordLabel: trf.transferNumber,
          referenceNumber: trf.transferNumber,
          newValues: { status: 'closed', totalShortage, reason },
          outcome: 'success',
        },
        session
      );

      return trf.toObject();
    },
    { requireTransaction: true }
  );
}

export async function reverseDispatchedTransfer(
  id: string,
  companyId: string,
  idempotencyKey: string,
  reason: string,
  actor: AuditActor
) {
  const replay = await StockTransferModel.findOne({
    companyId,
    reverseIdempotencyKey: idempotencyKey,
    status: 'reversed',
  }).lean();
  if (replay) return { idempotentReplay: true, transfer: replay, reversals: [] };

  return runInTransaction(
    async (session) => {
      const trf = await StockTransferModel.findOne({ _id: id, companyId }).session(session);
      if (!trf) throw new NotFoundError('StockTransfer');
      if (trf.status === 'reversed') {
        if (trf.reverseIdempotencyKey === idempotencyKey) {
          return { idempotentReplay: true, transfer: trf.toObject(), reversals: [] };
        }
        throw new ConflictError(`Transfer '${trf.transferNumber}' has already been reversed`);
      }
      if (trf.status !== 'in_transit') {
        throw new ConflictError(
          `Only unreceived 'in_transit' transfers can be reversed directly (current: '${trf.status}')`
        );
      }
      if (trf.items.some((i) => i.receivedQty > 0)) {
        throw new ConflictError('Partially received transfer cannot be reversed directly');
      }

      const movements = await StockMovementModel.find({
        companyId,
        referenceType: 'stock_transfer',
        referenceId: trf._id,
        type: 'transfer_out',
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

      for (const item of trf.items) {
        if (item.inTransitQty > 0 && item.destinationLocationId) {
          await adjustPendingCounters({
            session,
            companyId,
            productId: String(item.productId),
            warehouseId: String(trf.destinationWarehouseId),
            locationId: String(item.destinationLocationId),
            inTransitDelta: -item.inTransitQty,
          });
        }
        item.inTransitQty = 0;
      }

      trf.status = 'reversed';
      trf.reverseIdempotencyKey = idempotencyKey;
      await trf.save({ session });

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'REVERSE_STOCK_TRANSFER',
          module: 'StockTransfers',
          recordLabel: trf.transferNumber,
          referenceNumber: trf.transferNumber,
          newValues: { reason, reversalsCount: reversals.length },
          outcome: 'success',
        },
        session
      );

      return { idempotentReplay: false, transfer: trf.toObject(), reversals };
    },
    { requireTransaction: true }
  );
}

export async function cancelStockTransfer(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(
    async (session) => {
      const trf = await StockTransferModel.findOne({ _id: id, companyId }).session(session);
      if (!trf) throw new NotFoundError('StockTransfer');
      if (
        ['in_transit', 'partially_received', 'received', 'closed', 'cancelled', 'reversed'].includes(
          trf.status
        )
      ) {
        throw new ConflictError(`Cannot cancel transfer in status '${trf.status}'`);
      }

      for (let idx = 0; idx < trf.items.length; idx++) {
        const item = trf.items[idx];
        if (item.reservationId) {
          const rsv = await StockReservationModel.findById(item.reservationId).session(session).lean();
          if (rsv && rsv.remainingQty > 0) {
            await releaseReservation(
              {
                companyId,
                reservationId: String(item.reservationId),
                idempotencyKey: `cancel-trf:${trf._id}:item:${idx}`,
                reason: `StockTransfer ${trf.transferNumber} cancelled`,
              },
              actor,
              session
            );
          }
        }
      }

      trf.status = 'cancelled';
      await trf.save({ session });
      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'CANCEL_STOCK_TRANSFER',
          module: 'StockTransfers',
          recordLabel: trf.transferNumber,
          referenceNumber: trf.transferNumber,
          outcome: 'success',
        },
        session
      );
      return trf.toObject();
    },
    { requireTransaction: true }
  );
}
