import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const listBrandsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'inactive']).optional(),
});

export const createBrandBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  code: z.string().min(2).trim().toUpperCase(),
  name: z.string().min(2).trim(),
  nameAr: z.string().min(2).trim(),
  country: z.string().min(2).trim(),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const updateBrandBodySchema = createBrandBodySchema.omit({ companyId: true }).partial();
