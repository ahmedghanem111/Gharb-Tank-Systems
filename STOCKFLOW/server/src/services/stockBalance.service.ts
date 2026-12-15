import type { ClientSession } from 'mongoose';
import { StockBalanceModel, type IStockBalance } from '../models/StockBalance.model.js';
import { ConflictError, NotFoundError } from '../utils/AppError.js';

export interface BalanceDeltaResult {
  balanceBefore: number;
  balanceAfter: number;
  balance: IStockBalance;
}

/**
 * Atomically updates StockBalance.onHandQty and derives availableQty inside an active
 * MongoDB Replica Set transaction session. Acquires a WiredTiger document write lock
 * before validating negative-stock and reservation invariants.
 */
export async function applyStockDelta(params: {
  session: ClientSession;
  companyId: string;
  productId: string;
  warehouseId: string;
  locationId: string;
  delta: number;
  unitCost?: number;
  allowNegativeStock: boolean;
}): Promise<BalanceDeltaResult> {
  const { session, companyId, productId, warehouseId, locationId, delta, unitCost, allowNegativeStock } =
    params;

  const filter = { productId, warehouseId, locationId };

  if (delta < 0) {
    const existing = await StockBalanceModel.findOne(filter).session(session);
    if (!existing) {
      if (!allowNegativeStock) {
        throw new ConflictError('Insufficient stock: no balance record exists at this location');
      }
      // Create zeroed slot first if negative stock is explicitly permitted by policy
      await StockBalanceModel.create(
        [
          {
            companyId,
            productId,
            warehouseId,
            locationId,
            onHandQty: 0,
            reservedQty: 0,
            availableQty: 0,
            unitCost: unitCost ?? 0,
          },
        ],
        { session }
      );
    }
  } else {
    // Ensure balance document exists for inbound receipts
    await StockBalanceModel.findOneAndUpdate(
      filter,
      {
        $setOnInsert: {
          companyId,
          productId,
          warehouseId,
          locationId,
          onHandQty: 0,
          reservedQty: 0,
          availableQty: 0,
          incomingQty: 0,
          outgoingQty: 0,
          inTransitQty: 0,
          unitCost: unitCost ?? 0,
        },
      },
      { upsert: true, new: true, session }
    );
  }

  // Acquire document write lock and apply atomic delta
  const setFields: Record<string, unknown> = {};
  if (unitCost !== undefined && delta > 0) {
    setFields.unitCost = unitCost;
  }

  const updated = await StockBalanceModel.findOneAndUpdate(
    filter,
    {
      $inc: { onHandQty: delta },
      ...(Object.keys(setFields).length > 0 ? { $set: setFields } : {}),
    },
    { new: true, session }
  );

  if (!updated) {
    throw new NotFoundError('StockBalance');
  }

  const balanceBefore = updated.onHandQty - delta;
  const balanceAfter = updated.onHandQty;

  if (delta < 0 && !allowNegativeStock) {
    if (balanceAfter < 0) {
      throw new ConflictError(
        `Insufficient stock: on-hand quantity (${balanceBefore}) is less than requested outbound quantity (${Math.abs(delta)})`
      );
    }
    const availableBefore = Math.max(0, balanceBefore - updated.reservedQty);
    if (availableBefore < Math.abs(delta)) {
      throw new ConflictError(
        `Insufficient unreserved available stock: available (${availableBefore}), requested (${Math.abs(delta)}), reserved (${updated.reservedQty})`
      );
    }
  }

  const newAvailable = Math.max(0, updated.onHandQty - updated.reservedQty);
  if (updated.availableQty !== newAvailable) {
    updated.availableQty = newAvailable;
    await updated.save({ session });
  }

  return {
    balanceBefore,
    balanceAfter,
    balance: updated,
  };
}

/**
 * Atomically reserves available stock without altering onHandQty.
 */
export async function applyReservationDelta(params: {
  session: ClientSession;
  productId: string;
  warehouseId: string;
  locationId: string;
  deltaReserved: number; // positive to reserve, negative to release
}): Promise<IStockBalance> {
  const { session, productId, warehouseId, locationId, deltaReserved } = params;
  const filter = { productId, warehouseId, locationId };

  const updated = await StockBalanceModel.findOneAndUpdate(
    filter,
    { $inc: { reservedQty: deltaReserved } },
    { new: true, session }
  );

  if (!updated) {
    throw new ConflictError('No stock balance exists at the specified warehouse location');
  }

  if (updated.reservedQty < 0) {
    throw new ConflictError('Cannot release more quantity than is currently reserved');
  }

  if (deltaReserved > 0 && updated.reservedQty > updated.onHandQty) {
    const availableBefore = Math.max(0, updated.onHandQty - (updated.reservedQty - deltaReserved));
    throw new ConflictError(
      `Insufficient available stock to reserve: available (${availableBefore}), requested (${deltaReserved})`
    );
  }

  updated.availableQty = Math.max(0, updated.onHandQty - updated.reservedQty);
  await updated.save({ session });
  return updated;
}

/**
 * Updates pending pipeline counters (incomingQty, outgoingQty, inTransitQty) inside an active transaction.
 */
export async function adjustPendingCounters(params: {
  session: ClientSession;
  companyId: string;
  productId: string;
  warehouseId: string;
  locationId: string;
  incomingDelta?: number;
  outgoingDelta?: number;
  inTransitDelta?: number;
}): Promise<IStockBalance> {
  const {
    session,
    companyId,
    productId,
    warehouseId,
    locationId,
    incomingDelta = 0,
    outgoingDelta = 0,
    inTransitDelta = 0,
  } = params;

  const filter = { productId, warehouseId, locationId };
  await StockBalanceModel.findOneAndUpdate(
    filter,
    {
      $setOnInsert: {
        companyId,
        productId,
        warehouseId,
        locationId,
        onHandQty: 0,
        reservedQty: 0,
        availableQty: 0,
        incomingQty: 0,
        outgoingQty: 0,
        inTransitQty: 0,
        unitCost: 0,
      },
    },
    { upsert: true, new: true, session }
  );

  const updated = await StockBalanceModel.findOneAndUpdate(
    filter,
    {
      $inc: {
        incomingQty: incomingDelta,
        outgoingQty: outgoingDelta,
        inTransitQty: inTransitDelta,
      },
    },
    { new: true, session }
  );

  if (!updated) throw new NotFoundError('StockBalance');

  let clampNeeded = false;
  if (updated.incomingQty < 0) {
    updated.incomingQty = 0;
    clampNeeded = true;
  }
  if (updated.outgoingQty < 0) {
    updated.outgoingQty = 0;
    clampNeeded = true;
  }
  if (updated.inTransitQty < 0) {
    updated.inTransitQty = 0;
    clampNeeded = true;
  }
  if (clampNeeded) await updated.save({ session });

  return updated;
}
