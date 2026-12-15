import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const listCategoriesQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'inactive']).optional(),
  parentId: z.string().optional(),
});

export const createCategoryBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  code: z.string().min(2).trim().toUpperCase(),
  name: z.string().min(2).trim(),
  nameAr: z.string().min(2).trim(),
  parentId: objectIdSchema.nullable().optional(),
  description: z.string().optional(),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const updateCategoryBodySchema = createCategoryBodySchema
  .omit({ companyId: true })
  .partial();
