import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from './common.validator.js';

export const idempotencyBodySchema = z.object({
  idempotencyKey: z.string().min(4).max(128).trim(),
});

// Purchase Orders
export const poListQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  supplierId: objectIdSchema.optional(),
  status: z
    .enum([
      'draft',
      'pending_approval',
      'approved',
      'partially_received',
      'received',
      'completed',
      'cancelled',
    ])
    .optional(),
});

const poItemSchema = z.object({
  productId: objectIdSchema,
  orderedQty: z.number().positive(),
  unitPrice: z.number().min(0),
  taxRate: z.number().min(0).max(100).optional(),
  discountAmount: z.number().min(0).optional(),
});

export const createPoBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  supplierId: objectIdSchema,
  warehouseId: objectIdSchema,
  expectedDeliveryDate: z.string().optional(),
  paymentTerms: z.string().optional(),
  notes: z.string().optional(),
  items: z.array(poItemSchema).min(1),
});

export const updatePoBodySchema = z.object({
  supplierId: objectIdSchema.optional(),
  warehouseId: objectIdSchema.optional(),
  expectedDeliveryDate: z.string().optional(),
  paymentTerms: z.string().optional(),
  notes: z.string().optional(),
  items: z.array(poItemSchema).min(1).optional(),
});

// Goods Receipts
export const grnListQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  purchaseOrderId: objectIdSchema.optional(),
  status: z
    .enum([
      'draft',
      'submitted',
      'receiving',
      'inspection',
      'under_inspection',
      'approved',
      'posted',
      'cancelled',
    ])
    .optional(),
});

export const createGrnBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  purchaseOrderId: objectIdSchema.optional(),
  supplierId: objectIdSchema.optional(),
  warehouseId: objectIdSchema,
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        purchaseOrderItemId: objectIdSchema.optional(),
        productId: objectIdSchema,
        locationId: objectIdSchema,
        orderedQty: z.number().min(0).optional(),
        receivedQty: z.number().positive(),
        acceptedQty: z.number().min(0).optional(),
        rejectedQty: z.number().min(0).optional(),
        damagedQty: z.number().min(0).optional(),
        unitCost: z.number().min(0),
        batchNumber: z.string().optional(),
        expiryDate: z.string().optional(),
        serialNumbers: z.array(z.string()).optional(),
        inspectionStatus: z.enum(['pending', 'passed', 'failed']).optional(),
        notes: z.string().optional(),
      })
    )
    .min(1),
});

export const inspectGrnBodySchema = z.object({
  items: z
    .array(
      z.object({
        itemId: objectIdSchema,
        acceptedQty: z.number().min(0),
        rejectedQty: z.number().min(0).default(0),
        damagedQty: z.number().min(0).default(0),
        inspectionStatus: z.enum(['passed', 'failed']),
      })
    )
    .optional(),
  notes: z.string().optional(),
});

// Stock Issues
export const issueListQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  reason: z.string().optional(),
  status: z
    .enum([
      'draft',
      'pending_approval',
      'approved',
      'picking',
      'ready_for_dispatch',
      'posted',
      'cancelled',
      'reversed',
    ])
    .optional(),
});

export const createIssueBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  warehouseId: objectIdSchema,
  reason: z.string().min(2).trim(),
  recipient: z.string().optional(),
  department: z.string().optional(),
  costCenter: z.string().optional(),
  externalReference: z.string().optional(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: objectIdSchema,
        locationId: objectIdSchema,
        requestedQty: z.number().positive(),
        batchNumber: z.string().optional(),
        serialNumbers: z.array(z.string()).optional(),
      })
    )
    .min(1),
});

export const reverseDocBodySchema = z.object({
  idempotencyKey: z.string().min(4).max(128).trim(),
  reason: z.string().min(3).trim(),
});

export const reverseIssueBodySchema = reverseDocBodySchema;

// Stock Transfers
export const transferListQuerySchema = paginationQuerySchema.extend({
  sourceWarehouseId: objectIdSchema.optional(),
  destinationWarehouseId: objectIdSchema.optional(),
  status: z
    .enum([
      'draft',
      'pending_approval',
      'approved',
      'in_transit',
      'partially_received',
      'received',
      'cancelled',
      'reversed',
    ])
    .optional(),
});

export const createTransferBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  sourceWarehouseId: objectIdSchema,
  destinationWarehouseId: objectIdSchema,
  expectedArrival: z.string().optional(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: objectIdSchema,
        sourceLocationId: objectIdSchema,
        destinationLocationId: objectIdSchema,
        requestedQty: z.number().positive(),
        batchNumber: z.string().optional(),
        serialNumbers: z.array(z.string()).optional(),
      })
    )
    .min(1),
});

export const receiveTransferBodySchema = z.object({
  idempotencyKey: z.string().min(4).max(128).trim(),
  items: z
    .array(
      z.object({
        itemId: objectIdSchema,
        receiveQty: z.number().min(0),
        destinationLocationId: objectIdSchema.optional(),
      })
    )
    .optional(),
});

export const closeDiscrepancyBodySchema = z.object({
  reason: z.string().min(3).trim(),
});

// Stock Adjustments
export const adjustmentListQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  adjustmentType: z.enum(['increase', 'decrease', 'damage', 'loss', 'correction', 'other']).optional(),
  status: z
    .enum(['draft', 'pending_approval', 'approved', 'posted', 'cancelled', 'reversed'])
    .optional(),
});

export const createAdjustmentBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  warehouseId: objectIdSchema,
  adjustmentType: z.enum(['increase', 'decrease', 'damage', 'loss', 'correction', 'other']),
  reason: z.string().min(3).trim(),
  supportingDocuments: z.array(z.string()).optional(),
  items: z
    .array(
      z.object({
        productId: objectIdSchema,
        locationId: objectIdSchema,
        quantityDelta: z.number().refine((n) => n !== 0, 'quantityDelta cannot be 0'),
        batchNumber: z.string().optional(),
        expiryDate: z.string().optional(),
        serialNumbers: z.array(z.string()).optional(),
      })
    )
    .min(1),
});

// Stock Counts
export const stockCountListQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  countType: z.enum(['full', 'cycle', 'warehouse', 'location', 'product']).optional(),
  status: z
    .enum([
      'draft',
      'in_progress',
      'submitted',
      'under_review',
      'recount',
      'approved',
      'posted',
      'cancelled',
    ])
    .optional(),
});

export const createStockCountBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  countType: z.enum(['full', 'cycle', 'warehouse', 'location', 'product']),
  warehouseId: objectIdSchema,
  blindCounting: z.boolean().default(true),
  assignedTo: objectIdSchema.optional(),
  locationIds: z.array(objectIdSchema).optional(),
  productIds: z.array(objectIdSchema).optional(),
  notes: z.string().optional(),
});

export const recordPhysicalCountsBodySchema = z.object({
  counts: z
    .array(
      z.object({
        itemId: objectIdSchema.optional(),
        productId: objectIdSchema.optional(),
        locationId: objectIdSchema.optional(),
        physicalQty: z.number().min(0),
        varianceReason: z.string().optional(),
      })
    )
    .min(1),
});

export const recountBodySchema = z.object({
  itemIds: z.array(objectIdSchema).optional(),
  notes: z.string().optional(),
});

export const reconcileCountBodySchema = z.object({
  idempotencyKey: z.string().min(4).max(128).trim(),
  notes: z.string().optional(),
});

// Returns
export const returnListQuerySchema = paginationQuerySchema.extend({
  warehouseId: objectIdSchema.optional(),
  returnType: z.enum(['customer_return', 'supplier_return', 'internal_return']).optional(),
  status: z
    .enum([
      'draft',
      'submitted',
      'under_inspection',
      'approved',
      'rejected',
      'posted',
      'cancelled',
      'reversed',
    ])
    .optional(),
});

export const createReturnBodySchema = z.object({
  companyId: objectIdSchema.optional(),
  returnType: z.enum(['customer_return', 'supplier_return', 'internal_return']),
  warehouseId: objectIdSchema,
  supplierId: objectIdSchema.optional(),
  originalReference: z.string().optional(),
  reason: z.string().min(3).trim(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: objectIdSchema,
        locationId: objectIdSchema,
        quantity: z.number().positive(),
        condition: z
          .enum(['good', 'damaged', 'quarantined', 'under_inspection', 'rejected'])
          .optional(),
        restockApproved: z.boolean().optional(),
        batchNumber: z.string().optional(),
        expiryDate: z.string().optional(),
        serialNumbers: z.array(z.string()).optional(),
        notes: z.string().optional(),
      })
    )
    .min(1),
});

export const inspectReturnBodySchema = z.object({
  items: z
    .array(
      z.object({
        itemId: objectIdSchema.optional(),
        productId: objectIdSchema.optional(),
        condition: z.enum(['good', 'damaged', 'quarantined', 'under_inspection', 'rejected']),
        restockApproved: z.boolean(),
        notes: z.string().optional(),
      })
    )
    .min(1),
});

export const decideReturnBodySchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  notes: z.string().optional(),
});

// Analytics & Reports
export const dashboardQuerySchema = z.object({
  companyId: objectIdSchema.optional(),
  warehouseId: objectIdSchema.optional(),
  categoryId: objectIdSchema.optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const reportQuerySchema = z.object({
  companyId: objectIdSchema.optional(),
  warehouseId: objectIdSchema.optional(),
  productId: objectIdSchema.optional(),
  type: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  format: z.enum(['csv', 'excel']).optional(),
  lang: z.enum(['en', 'ar']).optional(),
});
