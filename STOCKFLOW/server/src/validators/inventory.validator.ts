import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const listBalancesQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  locationId: objectIdSchema.optional(),
  productId: objectIdSchema.optional(),
});

export const listMovementsQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  productId: objectIdSchema.optional(),
  type: z
    .enum([
      'goods_receipt',
      'stock_issue',
      'transfer_out',
      'transfer_in',
      'adjustment_in',
      'adjustment_out',
      'return_restock',
      'reversal',
    ])
    .optional(),
});

export const postStockTransactionBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  productId: objectIdSchema,
  warehouseId: objectIdSchema,
  locationId: objectIdSchema,
  type: z.enum([
    'goods_receipt',
    'stock_issue',
    'transfer_out',
    'transfer_in',
    'adjustment_in',
    'adjustment_out',
    'return_restock',
  ]),
  direction: z.enum(['inbound', 'outbound']).optional(),
  quantity: z.number().positive(),
  unitCost: z.number().min(0).optional(),
  referenceNumber: z.string().min(2).trim().toUpperCase(),
  referenceType: z
    .enum([
      'goods_receipt',
      'stock_issue',
      'stock_transfer',
      'stock_adjustment',
      'stock_count',
      'return',
      'stock_engine',
    ])
    .optional(),
  referenceId: objectIdSchema.optional(),
  idempotencyKey: z.string().min(4).max(128).trim(),
  batchNumber: z.string().trim().optional(),
  productionDate: z.string().datetime().optional(),
  expiryDate: z.string().datetime().optional(),
  serialNumbers: z.array(z.string().min(1).trim()).optional(),
  notes: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const reverseStockTransactionBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  movementId: objectIdSchema,
  idempotencyKey: z.string().min(4).max(128).trim(),
  reason: z.string().min(3).trim(),
});

export const listReservationsQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  productId: objectIdSchema.optional(),
  status: z.enum(['active', 'partially_released', 'released']).optional(),
});

export const reserveStockBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  productId: objectIdSchema,
  warehouseId: objectIdSchema,
  locationId: objectIdSchema,
  quantity: z.number().positive(),
  referenceType: z
    .enum(['stock_issue', 'stock_transfer', 'sales_order', 'manual_reservation'])
    .optional(),
  referenceNumber: z.string().min(2).trim().toUpperCase(),
  referenceId: objectIdSchema.optional(),
  idempotencyKey: z.string().min(4).max(128).trim(),
  batchNumber: z.string().trim().optional(),
  serialNumbers: z.array(z.string().min(1).trim()).optional(),
  notes: z.string().optional(),
  expiresAt: z.string().datetime().optional(),
});

export const releaseReservationBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  quantity: z.number().positive().optional(),
  idempotencyKey: z.string().min(4).max(128).trim(),
  reason: z.string().optional(),
});
