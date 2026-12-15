import { Router } from 'express';
import * as supplierController from '../controllers/supplier.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validator.js';
import {
  createSupplierBodySchema,
  listSuppliersQuerySchema,
  updateSupplierBodySchema,
} from '../validators/supplier.validator.js';

export const supplierRouter = Router();
supplierRouter.use(requireAuth);

supplierRouter.get(
  '/',
  requirePermission('suppliers.view'),
  validate({ query: listSuppliersQuerySchema }),
  supplierController.list
);
supplierRouter.get(
  '/:id',
  requirePermission('suppliers.view'),
  validate({ params: idParamsSchema }),
  supplierController.getById
);
supplierRouter.post(
  '/',
  requirePermission('suppliers.manage'),
  validate({ body: createSupplierBodySchema }),
  supplierController.create
);
supplierRouter.patch(
  '/:id',
  requirePermission('suppliers.manage'),
  validate({ params: idParamsSchema, body: updateSupplierBodySchema }),
  supplierController.update
);
