import crypto from 'node:crypto';
import type { ClientSession, FilterQuery } from 'mongoose';
import { BatchModel } from '../models/Batch.model.js';
import { SerialNumberModel } from '../models/SerialNumber.model.js';
import { StockBalanceModel } from '../models/StockBalance.model.js';
import {
  StockReservationModel,
  type IStockReservation,
} from '../models/StockReservation.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { runInTransaction } from '../utils/transaction.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { applyReservationDelta } from './stockBalance.service.js';
import { getEffectiveStockPolicy, resolveBatchByPolicy } from './stockPolicy.service.js';
import { validateStockEntities } from './stockValidation.service.js';

export interface ReserveStockInput {
  companyId: string;
  productId: string;
  warehouseId: string;
  locationId: string;
  quantity: number;
  referenceType?: IStockReservation['referenceType'];
  referenceNumber: string;
  referenceId?: string;
  idempotencyKey: string;
  batchNumber?: string;
  serialNumbers?: string[];
  notes?: string;
  expiresAt?: string;
}

export interface ReleaseReservationInput {
  companyId: string;
  reservationId: string;
  quantity?: number;
  idempotencyKey: string;
  reason?: string;
}

export async function reserveStock(
  input: ReserveStockInput,
  actor: AuditActor,
  externalSession?: ClientSession
) {
  const existingQuery = StockReservationModel.findOne({
    companyId: input.companyId,
    idempotencyKey: input.idempotencyKey,
  });
  if (externalSession) existingQuery.session(externalSession);
  const existing = await existingQuery.lean();

  if (existing) {
    const balQ = StockBalanceModel.findOne({
      productId: existing.productId,
      warehouseId: existing.warehouseId,
      locationId: existing.locationId,
    });
    if (externalSession) balQ.session(externalSession);
    const balance = await balQ.lean();
    return { idempotentReplay: true, reservation: existing, balance };
  }

  const execute = async (session: ClientSession) => {
    const txExisting = await StockReservationModel.findOne({
      companyId: input.companyId,
      idempotencyKey: input.idempotencyKey,
    })
      .session(session)
      .lean();

    if (txExisting) {
      const balance = await StockBalanceModel.findOne({
        productId: txExisting.productId,
        warehouseId: txExisting.warehouseId,
        locationId: txExisting.locationId,
      })
        .session(session)
        .lean();
      return { idempotentReplay: true, reservation: txExisting, balance };
    }

    const { product, warehouse, location } = await validateStockEntities({
      companyId: input.companyId,
      productId: input.productId,
      warehouseId: input.warehouseId,
      locationId: input.locationId,
      quantity: input.quantity,
      session,
    });

    const policy = await getEffectiveStockPolicy(input.companyId, session);
    let resolvedBatchId: string | undefined;
    const normalizedSerials = (input.serialNumbers ?? []).map((s) => s.trim().toUpperCase());

    if (product.trackingType === 'batch' || product.trackingType === 'expiry') {
      const batch = input.batchNumber
        ? await BatchModel.findOne({
            companyId: input.companyId,
            productId: product._id,
            warehouseId: warehouse._id,
            locationId: location._id,
            batchNumber: input.batchNumber.trim().toUpperCase(),
          }).session(session)
        : await resolveBatchByPolicy({
            companyId: input.companyId,
            productId: String(product._id),
            warehouseId: String(warehouse._id),
            locationId: String(location._id),
            requiredQty: input.quantity,
            strategy: policy.allocationStrategy,
            session,
          });

      if (!batch) {
        throw new BadRequestError('Specified batch not found at this location');
      }
      if (batch.quantity - batch.reservedQty < input.quantity) {
        throw new ConflictError('Insufficient unreserved quantity in specified batch');
      }
      batch.reservedQty += input.quantity;
      await batch.save({ session });
      resolvedBatchId = String(batch._id);
    }

    if (product.trackingType === 'serial') {
      if (!Number.isInteger(input.quantity) || normalizedSerials.length !== input.quantity) {
        throw new BadRequestError(
          `Serial-tracked reservation requires exactly ${input.quantity} serial number(s)`
        );
      }
      const serialDocs = await SerialNumberModel.find({
        companyId: input.companyId,
        productId: product._id,
        warehouseId: warehouse._id,
        locationId: location._id,
        serialNumber: { $in: normalizedSerials },
      }).session(session);

      if (serialDocs.length !== normalizedSerials.length) {
        throw new BadRequestError('One or more serial numbers not found at this location');
      }
      for (const doc of serialDocs) {
        if (doc.status !== 'available') {
          throw new ConflictError(`Serial '${doc.serialNumber}' is already '${doc.status}'`);
        }
        doc.status = 'reserved';
        await doc.save({ session });
      }
    }

    const balance = await applyReservationDelta({
      session,
      productId: input.productId,
      warehouseId: input.warehouseId,
      locationId: input.locationId,
      deltaReserved: input.quantity,
    });

    const reservationNumber = `RSV-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const [reservation] = await StockReservationModel.create(
      [
        {
          companyId: input.companyId,
          reservationNumber,
          referenceType: input.referenceType ?? 'manual_reservation',
          referenceNumber: input.referenceNumber,
          referenceId: input.referenceId,
          idempotencyKey: input.idempotencyKey,
          productId: input.productId,
          warehouseId: input.warehouseId,
          locationId: input.locationId,
          batchId: resolvedBatchId,
          serialNumbers: normalizedSerials,
          reservedQty: input.quantity,
          releasedQty: 0,
          remainingQty: input.quantity,
          status: 'active',
          actorType: actor.actorType,
          createdBy: actor.userId,
          notes: input.notes ?? '',
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
        },
      ],
      { session }
    );

    await recordAuditEvent(
      {
        companyId: input.companyId,
        actor,
        action: 'RESERVE_STOCK',
        module: 'StockReservation',
        recordLabel: `${product.sku} @ ${warehouse.code}/${location.code}`,
        referenceNumber: reservationNumber,
        newValues: {
          reservedQty: input.quantity,
          balanceReservedQty: balance.reservedQty,
          balanceAvailableQty: balance.availableQty,
        },
        outcome: 'success',
      },
      session
    );

    return {
      idempotentReplay: false,
      reservation: reservation.toObject(),
      balance: balance.toObject(),
    };
  };

  if (externalSession) return execute(externalSession);
  return runInTransaction(execute, { requireTransaction: true });
}

export async function releaseReservation(
  input: ReleaseReservationInput,
  actor: AuditActor,
  externalSession?: ClientSession
) {
  const replayQ = StockReservationModel.findOne({
    _id: input.reservationId,
    companyId: input.companyId,
    releaseIdempotencyKeys: input.idempotencyKey,
  });
  if (externalSession) replayQ.session(externalSession);
  const existingReplay = await replayQ.lean();

  if (existingReplay) {
    const balQ = StockBalanceModel.findOne({
      productId: existingReplay.productId,
      warehouseId: existingReplay.warehouseId,
      locationId: existingReplay.locationId,
    });
    if (externalSession) balQ.session(externalSession);
    const balance = await balQ.lean();
    return { idempotentReplay: true, reservation: existingReplay, balance };
  }

  const execute = async (session: ClientSession) => {
      const reservation = await StockReservationModel.findOne({
        _id: input.reservationId,
        companyId: input.companyId,
      }).session(session);

      if (!reservation) {
        throw new NotFoundError('StockReservation');
      }

      if (reservation.releaseIdempotencyKeys.includes(input.idempotencyKey)) {
        const balance = await StockBalanceModel.findOne({
          productId: reservation.productId,
          warehouseId: reservation.warehouseId,
          locationId: reservation.locationId,
        })
          .session(session)
          .lean();
        return { idempotentReplay: true, reservation: reservation.toObject(), balance };
      }

      if (reservation.status === 'released' || reservation.remainingQty <= 0) {
        throw new ConflictError('Reservation is already fully released');
      }

      const releaseQty = input.quantity ?? reservation.remainingQty;
      if (releaseQty <= 0 || releaseQty > reservation.remainingQty) {
        throw new BadRequestError(
          `Release quantity (${releaseQty}) must be between 1 and remaining reserved quantity (${reservation.remainingQty})`
        );
      }

      if (reservation.batchId) {
        const batch = await BatchModel.findById(reservation.batchId).session(session);
        if (batch) {
          batch.reservedQty = Math.max(0, batch.reservedQty - releaseQty);
          await batch.save({ session });
        }
      }

      if (reservation.serialNumbers.length > 0) {
        if (releaseQty !== reservation.remainingQty) {
          throw new BadRequestError('Serial-tracked reservations must be released in full');
        }
        await SerialNumberModel.updateMany(
          {
            companyId: input.companyId,
            productId: reservation.productId,
            serialNumber: { $in: reservation.serialNumbers },
            status: 'reserved',
          },
          { $set: { status: 'available' } },
          { session }
        );
      }

      const balance = await applyReservationDelta({
        session,
        productId: String(reservation.productId),
        warehouseId: String(reservation.warehouseId),
        locationId: String(reservation.locationId),
        deltaReserved: -releaseQty,
      });

      reservation.releasedQty += releaseQty;
      reservation.releaseIdempotencyKeys.push(input.idempotencyKey);
      await reservation.save({ session });

      await recordAuditEvent(
        {
          companyId: input.companyId,
          actor,
          action: 'RELEASE_STOCK_RESERVATION',
          module: 'StockReservation',
          recordLabel: reservation.reservationNumber,
          referenceNumber: reservation.referenceNumber,
          previousValues: { remainingQty: reservation.remainingQty + releaseQty },
          newValues: {
            releasedQty: releaseQty,
            remainingQty: reservation.remainingQty,
            balanceReservedQty: balance.reservedQty,
            balanceAvailableQty: balance.availableQty,
          },
          outcome: 'success',
        },
        session
      );

      return {
        idempotentReplay: false,
        reservation: reservation.toObject(),
        balance: balance.toObject(),
      };
  };

  if (externalSession) return execute(externalSession);
  return runInTransaction(execute, { requireTransaction: true });
}

export async function listReservations(
  query: Record<string, unknown>,
  scopedCompanyId?: string,
  allowedWarehouseIds: string[] | null = null
) {
  const { page, pageSize, skip, sort } = parseListQuery(
    query,
    ['createdAt', 'reservedQty', 'remainingQty', 'status'],
    'createdAt'
  );

  const filter: FilterQuery<IStockReservation> = {};
  const companyId = scopedCompanyId ?? (query.companyId as string | undefined);
  if (companyId) filter.companyId = companyId;
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.productId) filter.productId = query.productId;
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    StockReservationModel.find(filter)
      .populate('productId', 'sku name nameAr baseUnit')
      .populate('warehouseId', 'code name nameAr')
      .populate('locationId', 'code fullPath')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    StockReservationModel.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}
