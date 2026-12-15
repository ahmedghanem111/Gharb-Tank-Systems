import type { ClientSession } from 'mongoose';
import { BatchModel } from '../models/Batch.model.js';
import { SerialNumberModel } from '../models/SerialNumber.model.js';
import { StockBalanceModel } from '../models/StockBalance.model.js';
import {
  StockMovementModel,
  type IStockMovement,
  type MovementReferenceType,
  type MovementType,
} from '../models/StockMovement.model.js';
import { StoreSettingsModel } from '../models/StoreSettings.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { runInTransaction } from '../utils/transaction.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { emitOperationalNotification } from './notification.service.js';
import { applyStockDelta } from './stockBalance.service.js';
import { getEffectiveStockPolicy } from './stockPolicy.service.js';
import {
  validateAndApplyTrackingForPosting,
  validateStockEntities,
} from './stockValidation.service.js';

export interface PostStockTransactionInput {
  companyId: string;
  productId: string;
  warehouseId: string;
  locationId: string;
  type: Exclude<MovementType, 'reversal'>;
  direction?: 'inbound' | 'outbound';
  quantity: number;
  unitCost?: number;
  referenceNumber: string;
  referenceType?: MovementReferenceType;
  referenceId?: string;
  idempotencyKey: string;
  batchNumber?: string;
  productionDate?: string;
  expiryDate?: string;
  serialNumbers?: string[];
  notes?: string;
  metadata?: Record<string, unknown>;
  /**
   * Internal testing hook to inject a fault mid-transaction after balance/ledger writes
   * so full ACID rollback can be verified in automated tests.
   */
  __testHookFailAfterWrite?: () => void;
}

export interface ReverseStockTransactionInput {
  companyId: string;
  movementId: string;
  idempotencyKey: string;
  reason: string;
  __testHookFailAfterWrite?: () => void;
}

const INBOUND_TYPES = new Set<MovementType>([
  'goods_receipt',
  'transfer_in',
  'adjustment_in',
  'return_restock',
]);

function resolveDirection(type: Exclude<MovementType, 'reversal'>, explicit?: 'inbound' | 'outbound') {
  const expected: 'inbound' | 'outbound' = INBOUND_TYPES.has(type) ? 'inbound' : 'outbound';
  if (explicit && explicit !== expected) {
    throw new BadRequestError(`Movement type '${type}' must use direction '${expected}'`);
  }
  return expected;
}

export async function postStockTransaction(
  input: PostStockTransactionInput,
  actor: AuditActor,
  externalSession?: ClientSession
) {
  const direction = resolveDirection(input.type, input.direction);

  // Fast-path idempotency check before opening a transaction
  const existingQuery = StockMovementModel.findOne({
    companyId: input.companyId,
    idempotencyKey: input.idempotencyKey,
  });
  if (externalSession) existingQuery.session(externalSession);
  const existingMovement = await existingQuery.lean();

  if (existingMovement) {
    const balQuery = StockBalanceModel.findOne({
      productId: existingMovement.productId,
      warehouseId: existingMovement.warehouseId,
      locationId: existingMovement.locationId,
    });
    if (externalSession) balQuery.session(externalSession);
    const balance = await balQuery.lean();
    return {
      idempotentReplay: true,
      movement: existingMovement,
      balance,
    };
  }

  const executeWithinSession = async (session: ClientSession) => {
    // Re-check idempotency inside transaction for concurrency safety
    const txExisting = await StockMovementModel.findOne({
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
      return {
        idempotentReplay: true,
        movement: txExisting,
        balance,
      };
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

    const tracking = await validateAndApplyTrackingForPosting({
      companyId: input.companyId,
      product,
      warehouseId: input.warehouseId,
      locationId: input.locationId,
      direction,
      quantity: input.quantity,
      batchNumber: input.batchNumber,
      productionDate: input.productionDate,
      expiryDate: input.expiryDate,
      serialNumbers: input.serialNumbers,
      policy,
      session,
    });

    const delta = direction === 'inbound' ? input.quantity : -input.quantity;
    const effectiveUnitCost = input.unitCost ?? product.purchasePrice;

    const { balanceBefore, balanceAfter, balance } = await applyStockDelta({
      session,
      companyId: input.companyId,
      productId: input.productId,
      warehouseId: input.warehouseId,
      locationId: input.locationId,
      delta,
      unitCost: effectiveUnitCost,
      allowNegativeStock: policy.allowNegativeStock,
    });

    const [movement] = await StockMovementModel.create(
      [
        {
          companyId: input.companyId,
          referenceNumber: input.referenceNumber,
          referenceType: input.referenceType ?? 'stock_engine',
          referenceId: input.referenceId,
          idempotencyKey: input.idempotencyKey,
          type: input.type,
          direction,
          productId: input.productId,
          warehouseId: input.warehouseId,
          locationId: input.locationId,
          quantityDelta: delta,
          balanceBefore,
          balanceAfter,
          unitCost: effectiveUnitCost,
          batchId: tracking.batchId,
          batchNumber: tracking.batchNumber,
          serialNumbers: tracking.normalizedSerials,
          serialNumberIds: tracking.serialIds,
          performedBy: actor.userId ?? actor.label,
          actorContext: {
            actorType: actor.actorType,
            userId: actor.userId,
            label: actor.label,
          },
          metadata: input.metadata,
          notes: input.notes ?? '',
          postedAt: new Date(),
        },
      ],
      { session }
    );

    await recordAuditEvent(
      {
        companyId: input.companyId,
        actor,
        action: 'POST_STOCK_TRANSACTION',
        module: 'StockEngine',
        recordLabel: `${product.sku} @ ${warehouse.code}/${location.code}`,
        referenceNumber: input.referenceNumber,
        previousValues: { onHandQty: balanceBefore },
        newValues: {
          onHandQty: balanceAfter,
          availableQty: balance.availableQty,
          quantityDelta: delta,
          movementId: String(movement._id),
          idempotencyKey: input.idempotencyKey,
        },
        outcome: 'success',
      },
      session
    );

    // Emit low/out-of-stock alert when outbound posting crosses thresholds
    if (direction === 'outbound') {
      const settings = await StoreSettingsModel.findOne({ companyId: input.companyId })
        .session(session)
        .lean();
      if (settings?.lowStockAlertEnabled !== false) {
        if (balance.onHandQty <= 0) {
          await emitOperationalNotification(
            {
              companyId: input.companyId,
              category: 'out_of_stock',
              title: `Out of Stock: ${product.name} (${product.sku})`,
              titleAr: `نفاد المخزون: ${product.nameAr} (${product.sku})`,
              message: `${warehouse.code} (${location.fullPath}) reached ${balance.onHandQty} on-hand after ${input.referenceNumber}.`,
              messageAr: `وصل الرصيد في ${warehouse.code} (${location.fullPath}) إلى ${balance.onHandQty} بعد الحركة ${input.referenceNumber}.`,
              actionLink: '/inventory',
              dedupeUnread: true,
            },
            session
          );
        } else if (balance.availableQty <= product.reorderPoint) {
          await emitOperationalNotification(
            {
              companyId: input.companyId,
              category: 'low_stock',
              title: `Low Stock: ${product.name} (${product.sku})`,
              titleAr: `انخفاض المخزون: ${product.nameAr} (${product.sku})`,
              message: `${warehouse.code} available (${balance.availableQty}) is at/below reorder point (${product.reorderPoint}).`,
              messageAr: `الكمية المتاحة في ${warehouse.code} (${balance.availableQty}) أقل من أو تساوي نقطة إعادة الطلب (${product.reorderPoint}).`,
              actionLink: `/products/${product._id}`,
              dedupeUnread: true,
            },
            session
          );
        }
      }
    }

    if (input.__testHookFailAfterWrite) {
      input.__testHookFailAfterWrite();
    }

    return {
      idempotentReplay: false,
      movement: movement.toObject(),
      balance: balance.toObject(),
    };
  };

  if (externalSession) {
    return executeWithinSession(externalSession);
  }

  try {
    return await runInTransaction(executeWithinSession, { requireTransaction: true });
  } catch (err) {
    // Handle concurrent unique idempotencyKey race gracefully
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: unknown }).code === 11000
    ) {
      const raced = await StockMovementModel.findOne({
        companyId: input.companyId,
        idempotencyKey: input.idempotencyKey,
      }).lean();
      if (raced) {
        const balance = await StockBalanceModel.findOne({
          productId: raced.productId,
          warehouseId: raced.warehouseId,
          locationId: raced.locationId,
        }).lean();
        return {
          idempotentReplay: true,
          movement: raced,
          balance,
        };
      }
    }

    // Best-effort audit record of rejected operation (outside rolled-back transaction)
    await recordAuditEvent({
      companyId: input.companyId,
      actor,
      action: 'REJECT_STOCK_TRANSACTION',
      module: 'StockEngine',
      recordLabel: `${input.type} (${input.quantity})`,
      referenceNumber: input.referenceNumber,
      newValues: {
        error: err instanceof Error ? err.message : 'Rejected',
        idempotencyKey: input.idempotencyKey,
      },
      outcome: 'failed',
    }).catch(() => undefined);

    throw err;
  }
}

export async function reverseStockTransaction(
  input: ReverseStockTransactionInput,
  actor: AuditActor,
  externalSession?: ClientSession
) {
  // Idempotent replay by reversal idempotencyKey
  const existingQuery = StockMovementModel.findOne({
    companyId: input.companyId,
    idempotencyKey: input.idempotencyKey,
  });
  if (externalSession) existingQuery.session(externalSession);
  const existingByKey = await existingQuery.lean();

  if (existingByKey) {
    const balQuery = StockBalanceModel.findOne({
      productId: existingByKey.productId,
      warehouseId: existingByKey.warehouseId,
      locationId: existingByKey.locationId,
    });
    if (externalSession) balQuery.session(externalSession);
    const balance = await balQuery.lean();
    return {
      idempotentReplay: true,
      reversalMovement: existingByKey,
      balance,
    };
  }

  const executeWithinSession = async (session: ClientSession) => {
    const original: IStockMovement | null = await StockMovementModel.findOne({
      _id: input.movementId,
      companyId: input.companyId,
    }).session(session);

      if (!original) {
        throw new NotFoundError('Original StockMovement');
      }

      if (original.type === 'reversal') {
        throw new BadRequestError('A reversal movement cannot itself be reversed');
      }

      const alreadyReversed = await StockMovementModel.findOne({
        reversedMovementId: original._id,
      }).session(session);

      if (alreadyReversed) {
        throw new ConflictError(
          `Movement '${original.referenceNumber}' has already been reversed`
        );
      }

      const policy = await getEffectiveStockPolicy(input.companyId, session);
      const reversalDelta = -original.quantityDelta;
      const reversalDirection: 'inbound' | 'outbound' =
        reversalDelta >= 0 ? 'inbound' : 'outbound';

      // Restore or deduct tracked Batch/Serial records atomically
      if (original.batchId) {
        const batch = await BatchModel.findById(original.batchId).session(session);
        if (batch) {
          const nextBatchQty = batch.quantity + reversalDelta;
          if (nextBatchQty < batch.reservedQty && !policy.allowNegativeStock) {
            throw new ConflictError(
              `Cannot reverse batch '${batch.batchNumber}': reserved units depend on it`
            );
          }
          batch.quantity = Math.max(0, nextBatchQty);
          await batch.save({ session });
        }
      }

      if (original.serialNumbers.length > 0) {
        const serialDocs = await SerialNumberModel.find({
          companyId: input.companyId,
          productId: original.productId,
          serialNumber: { $in: original.serialNumbers },
        }).session(session);

        if (reversalDirection === 'outbound') {
          // Reversing an inbound receipt: serials must still be 'available'
          for (const sn of serialDocs) {
            if (sn.status !== 'available') {
              throw new ConflictError(
                `Cannot reverse receipt: serial '${sn.serialNumber}' is currently '${sn.status}'`
              );
            }
            sn.status = 'returned';
            await sn.save({ session });
          }
        } else {
          // Reversing an outbound issue: restore dispatched serials back to 'available'
          for (const sn of serialDocs) {
            sn.status = 'available';
            await sn.save({ session });
          }
        }
      }

      const { balanceBefore, balanceAfter, balance } = await applyStockDelta({
        session,
        companyId: input.companyId,
        productId: String(original.productId),
        warehouseId: String(original.warehouseId),
        locationId: String(original.locationId),
        delta: reversalDelta,
        unitCost: original.unitCost,
        allowNegativeStock: policy.allowNegativeStock,
      });

      const [reversalMovement] = await StockMovementModel.create(
        [
          {
            companyId: input.companyId,
            referenceNumber: `REV-${original.referenceNumber}`,
            referenceType: 'reversal',
            referenceId: original._id,
            idempotencyKey: input.idempotencyKey,
            type: 'reversal',
            direction: reversalDirection,
            productId: original.productId,
            warehouseId: original.warehouseId,
            locationId: original.locationId,
            quantityDelta: reversalDelta,
            balanceBefore,
            balanceAfter,
            unitCost: original.unitCost,
            batchId: original.batchId,
            batchNumber: original.batchNumber,
            serialNumbers: original.serialNumbers,
            serialNumberIds: original.serialNumberIds,
            reversedMovementId: original._id,
            performedBy: actor.userId ?? actor.label,
            actorContext: {
              actorType: actor.actorType,
              userId: actor.userId,
              label: actor.label,
            },
            notes: input.reason,
            postedAt: new Date(),
          },
        ],
        { session }
      );

      await recordAuditEvent(
        {
          companyId: input.companyId,
          actor,
          action: 'REVERSE_STOCK_TRANSACTION',
          module: 'StockEngine',
          recordLabel: `REV-${original.referenceNumber}`,
          referenceNumber: original.referenceNumber,
          previousValues: { onHandQty: balanceBefore, originalMovementId: String(original._id) },
          newValues: {
            onHandQty: balanceAfter,
            reversalDelta,
            reversalMovementId: String(reversalMovement._id),
          },
          outcome: 'success',
        },
        session
      );

      if (input.__testHookFailAfterWrite) {
        input.__testHookFailAfterWrite();
      }

      return {
        idempotentReplay: false,
        reversalMovement: reversalMovement.toObject(),
        balance: balance.toObject(),
      };
  };

  if (externalSession) {
    return executeWithinSession(externalSession);
  }

  return runInTransaction(executeWithinSession, { requireTransaction: true });
}
