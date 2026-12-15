import { Router } from 'express';
import * as warehouseController from '../controllers/warehouse.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validator.js';
import {
  createWarehouseBodySchema,
  listWarehousesQuerySchema,
  updateWarehouseBodySchema,
} from '../validators/warehouse.validator.js';

export const warehouseRouter = Router();
warehouseRouter.use(requireAuth);

warehouseRouter.get(
  '/',
  requirePermission('warehouses.view'),
  validate({ query: listWarehousesQuerySchema }),
  warehouseController.list
);
warehouseRouter.get(
  '/:id',
  requirePermission('warehouses.view'),
  validate({ params: idParamsSchema }),
  warehouseController.getById
);
warehouseRouter.post(
  '/',
  requirePermission('warehouses.manage'),
  validate({ body: createWarehouseBodySchema }),
  warehouseController.create
);
warehouseRouter.patch(
  '/:id',
  requirePermission('warehouses.manage'),
  validate({ params: idParamsSchema, body: updateWarehouseBodySchema }),
  warehouseController.update
);
