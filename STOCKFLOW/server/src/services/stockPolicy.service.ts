import type { ClientSession } from 'mongoose';
import { BatchModel, type IBatch } from '../models/Batch.model.js';
import { StoreSettingsModel } from '../models/StoreSettings.model.js';
import { BadRequestError } from '../utils/AppError.js';

export interface EffectiveStockPolicy {
  allowNegativeStock: boolean;
  autoReserveOnApproval: boolean;
  allocationStrategy: 'FIFO' | 'FEFO';
  expiryAlertDays: number;
}

export async function getEffectiveStockPolicy(
  companyId: string,
  session?: ClientSession
): Promise<EffectiveStockPolicy> {
  const query = StoreSettingsModel.findOne({ companyId });
  if (session) query.session(session);
  const settings = await query.lean();

  return {
    allowNegativeStock: settings?.allowNegativeStock ?? false,
    autoReserveOnApproval: settings?.autoReserveOnApproval ?? true,
    allocationStrategy: settings?.allocationStrategy ?? 'FEFO',
    expiryAlertDays: settings?.expiryAlertDays ?? 30,
  };
}

/**
 * Selects an eligible batch according to FIFO (oldest createdAt) or FEFO (earliest expiryDate)
 * when a batch-tracked or expiry-tracked outbound/reservation request omits an explicit batchNumber.
 */
export async function resolveBatchByPolicy(params: {
  companyId: string;
  productId: string;
  warehouseId: string;
  locationId: string;
  requiredQty: number;
  strategy: 'FIFO' | 'FEFO';
  session: ClientSession;
}): Promise<IBatch> {
  const sort: Record<string, 1 | -1> =
    params.strategy === 'FEFO' ? { expiryDate: 1, createdAt: 1 } : { createdAt: 1 };

  const candidates = await BatchModel.find({
    companyId: params.companyId,
    productId: params.productId,
    warehouseId: params.warehouseId,
    locationId: params.locationId,
    status: { $in: ['available', 'expiring_soon'] },
  })
    .sort(sort)
    .session(params.session);

  const eligible = candidates.find(
    (b) => b.quantity - b.reservedQty >= params.requiredQty
  );

  if (!eligible) {
    throw new BadRequestError(
      `No eligible batch found under ${params.strategy} allocation policy with sufficient available quantity (${params.requiredQty})`
    );
  }
  return eligible;
}
