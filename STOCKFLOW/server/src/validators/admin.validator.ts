import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const companyListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'inactive']).optional(),
});

export const createCompanyBodySchema = z.object({
  code: z.string().min(2).trim().toUpperCase(),
  name: z.string().min(2).trim(),
  nameAr: z.string().min(2).trim(),
  defaultCurrency: z.enum(['USD', 'SAR', 'AED', 'EGP', 'EUR']).default('USD'),
  taxNumber: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const updateCompanyBodySchema = createCompanyBodySchema.partial();

export const branchListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'inactive']).optional(),
});

export const createBranchBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  code: z.string().min(2).trim().toUpperCase(),
  name: z.string().min(2).trim(),
  nameAr: z.string().min(2).trim(),
  city: z.string().min(2).trim().optional(),
  address: z.string().optional(),
  managerName: z.string().optional(),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const updateBranchBodySchema = createBranchBodySchema.omit({ companyId: true }).partial();

export const unitListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'inactive']).optional(),
});

export const createUnitBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  code: z.string().min(1).trim().toUpperCase(),
  name: z.string().min(1).trim(),
  nameAr: z.string().min(1).trim(),
  abbreviation: z.string().min(1).trim(),
  allowDecimal: z.boolean().default(false),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const updateUnitBodySchema = createUnitBodySchema.omit({ companyId: true }).partial();

export const userListQuerySchema = paginationQuerySchema.extend({
  roleId: objectIdSchema.optional(),
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
});

export const createUserBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  fullName: z.string().min(2).trim(),
  fullNameAr: z.string().min(2).trim(),
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(8),
  roleId: objectIdSchema,
  branchId: objectIdSchema.optional(),
  scopeType: z.enum(['company', 'branch', 'warehouse']).default('company'),
  scopedWarehouseIds: z.array(objectIdSchema).optional(),
});

export const updateUserBodySchema = z.object({
  fullName: z.string().min(2).trim().optional(),
  fullNameAr: z.string().min(2).trim().optional(),
  roleId: objectIdSchema.optional(),
  branchId: objectIdSchema.nullable().optional(),
  scopeType: z.enum(['company', 'branch', 'warehouse']).optional(),
  scopedWarehouseIds: z.array(objectIdSchema).optional(),
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
});

export const createRoleBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  name: z.string().min(2).trim(),
  nameAr: z.string().min(2).trim(),
  description: z.string().optional(),
  descriptionAr: z.string().optional(),
  permissions: z.array(z.string().min(1)).default([]),
});

export const updateRoleBodySchema = createRoleBodySchema.omit({ companyId: true }).partial();

export const auditListQuerySchema = paginationQuerySchema.extend({
  module: z.string().optional(),
  outcome: z.enum(['success', 'denied', 'failed']).optional(),
});

export const notificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z.coerce.boolean().optional(),
  severity: z.enum(['info', 'warning', 'critical']).optional(),
});

export const batchesQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  productId: objectIdSchema.optional(),
  status: z.enum(['available', 'quarantine', 'expiring_soon', 'expired', 'recalled']).optional(),
  expiringWithinDays: z.coerce.number().int().min(1).max(365).optional(),
});

export const updateBatchStatusBodySchema = z.object({
  status: z.enum(['available', 'quarantine', 'expiring_soon', 'expired', 'recalled']),
});

export const serialsQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  productId: objectIdSchema.optional(),
  status: z.enum(['available', 'reserved', 'issued', 'transferred', 'returned', 'damaged']).optional(),
});
