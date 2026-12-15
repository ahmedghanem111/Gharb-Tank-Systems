import { z } from 'zod';
import { objectIdSchema } from './common.validator.js';

export const settingsQuerySchema = z.object({
  companyId: objectIdSchema.optional(),
});

export const updateSettingsBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  companyName: z.string().min(2).trim().optional(),
  companyNameAr: z.string().min(2).trim().optional(),
  currency: z.enum(['USD', 'SAR', 'AED', 'EGP', 'EUR']).optional(),
  allowNegativeStock: z.boolean().optional(),
  autoReserveOnApproval: z.boolean().optional(),
  allowOverReceiving: z.boolean().optional(),
  requirePoApproval: z.boolean().optional(),
  requireAdjustmentApproval: z.boolean().optional(),
  requireCountApproval: z.boolean().optional(),
  defaultWarehouseId: objectIdSchema.nullable().optional(),
  allocationStrategy: z.enum(['FIFO', 'FEFO']).optional(),
  expiryAlertDays: z.number().int().min(1).max(365).optional(),
  lowStockAlertEnabled: z.boolean().optional(),
  documentPrefixes: z
    .object({
      PO: z.string().min(1).max(10).trim().optional(),
      GRN: z.string().min(1).max(10).trim().optional(),
      ISS: z.string().min(1).max(10).trim().optional(),
      TRF: z.string().min(1).max(10).trim().optional(),
      ADJ: z.string().min(1).max(10).trim().optional(),
      CNT: z.string().min(1).max(10).trim().optional(),
      RET: z.string().min(1).max(10).trim().optional(),
    })
    .optional(),
});
