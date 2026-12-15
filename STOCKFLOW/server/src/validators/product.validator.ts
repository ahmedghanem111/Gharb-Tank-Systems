import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const listProductsQuerySchema = paginationQuerySchema.extend({
  categoryId: objectIdSchema.optional(),
  brandId: objectIdSchema.optional(),
  status: z.enum(['active', 'draft', 'archived']).optional(),
  trackingType: z.enum(['none', 'batch', 'serial', 'expiry']).optional(),
});

export const createProductBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  name: z.string().min(2).trim(),
  nameAr: z.string().min(2).trim(),
  sku: z.string().min(2).trim().toUpperCase(),
  barcode: z.string().min(4).trim(),
  categoryId: objectIdSchema,
  brandId: objectIdSchema,
  unitId: objectIdSchema.optional(),
  description: z.string().optional(),
  imageUrl: z.string().url().optional(),
  baseUnit: z.string().min(1).trim(),
  baseUnitAr: z.string().min(1).trim(),
  additionalUnits: z
    .array(
      z.object({
        unitId: objectIdSchema.optional(),
        unitName: z.string().min(1),
        unitNameAr: z.string().min(1),
        conversionFactor: z.number().positive(),
        barcode: z.string().optional(),
      })
    )
    .optional(),
  purchasePrice: z.number().min(0),
  sellingPrice: z.number().min(0),
  minStockLevel: z.number().int().min(0).default(0),
  maxStockLevel: z.number().int().min(1).default(100),
  reorderPoint: z.number().int().min(0).default(0),
  preferredSupplierId: objectIdSchema,
  status: z.enum(['active', 'draft', 'archived']).default('active'),
  trackingType: z.enum(['none', 'batch', 'serial', 'expiry']).default('none'),
  variants: z
    .array(
      z.object({
        name: z.string().min(1),
        sku: z.string().min(2).toUpperCase(),
        barcode: z.string().min(4),
        purchasePrice: z.number().min(0),
        sellingPrice: z.number().min(0),
        attributes: z.record(z.string()).optional(),
      })
    )
    .optional(),
});

export const updateProductBodySchema = createProductBodySchema
  .omit({ companyId: true })
  .partial();
