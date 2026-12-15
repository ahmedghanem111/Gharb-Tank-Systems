import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const listSuppliersQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'inactive']).optional(),
});

export const createSupplierBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  code: z.string().min(2).trim().toUpperCase(),
  name: z.string().min(2).trim(),
  nameAr: z.string().min(2).trim(),
  contactPerson: z.string().min(2).trim(),
  phone: z.string().min(5).trim(),
  email: z.string().email(),
  address: z.string().min(3).trim(),
  taxId: z.string().optional(),
  leadTimeDays: z.number().int().min(0).default(5),
  onTimeRate: z.number().min(0).max(100).default(100),
  status: z.enum(['active', 'inactive']).default('active'),
  notes: z.string().optional(),
});

export const updateSupplierBodySchema = createSupplierBodySchema
  .omit({ companyId: true })
  .partial();
