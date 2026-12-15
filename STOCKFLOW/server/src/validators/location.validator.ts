import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const listLocationsQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  level: z.enum(['zone', 'rack', 'shelf', 'bin']).optional(),
  status: z.enum(['active', 'blocked']).optional(),
});

export const createLocationBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  warehouseId: objectIdSchema,
  parentId: objectIdSchema.nullable().optional(),
  level: z.enum(['zone', 'rack', 'shelf', 'bin']),
  code: z.string().min(1).trim().toUpperCase(),
  name: z.string().min(2).trim(),
  locationType: z.enum([
    'receiving',
    'bulk_storage',
    'picking',
    'cold_storage',
    'quarantine',
    'dispatch',
  ]),
  capacityUnits: z.number().int().min(1),
  status: z.enum(['active', 'blocked']).default('active'),
});

export const updateLocationBodySchema = z
  .object({
    name: z.string().min(2).trim(),
    locationType: z.enum([
      'receiving',
      'bulk_storage',
      'picking',
      'cold_storage',
      'quarantine',
      'dispatch',
    ]),
    capacityUnits: z.number().int().min(1),
    status: z.enum(['active', 'blocked']),
  })
  .partial();
