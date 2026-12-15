import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const listWarehousesQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'maintenance', 'inactive']).optional(),
});

export const createWarehouseBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(),
  code: z.string().min(2).trim().toUpperCase(),
  name: z.string().min(2).trim(),
  nameAr: z.string().min(2).trim(),
  branchName: z.string().min(2).trim(),
  address: z.string().min(3).trim(),
  managerName: z.string().min(2).trim(),
  phone: z.string().min(5).trim(),
  email: z.string().email(),
  status: z.enum(['active', 'maintenance', 'inactive']).default('active'),
  capacityUnits: z.number().int().min(1),
  description: z.string().optional(),
});

export const updateWarehouseBodySchema = createWarehouseBodySchema
  .omit({ companyId: true })
  .partial();
