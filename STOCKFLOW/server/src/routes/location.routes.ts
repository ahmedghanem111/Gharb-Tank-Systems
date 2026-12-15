import { Router } from 'express';
import * as locationController from '../controllers/location.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validator.js';
import {
  createLocationBodySchema,
  listLocationsQuerySchema,
  updateLocationBodySchema,
} from '../validators/location.validator.js';

export const locationRouter = Router();
locationRouter.use(requireAuth);

locationRouter.get(
  '/',
  requirePermission('warehouses.view'),
  validate({ query: listLocationsQuerySchema }),
  locationController.list
);
locationRouter.get(
  '/:id',
  requirePermission('warehouses.view'),
  validate({ params: idParamsSchema }),
  locationController.getById
);
locationRouter.post(
  '/',
  requirePermission('locations.manage'),
  validate({ body: createLocationBodySchema }),
  locationController.create
);
locationRouter.patch(
  '/:id',
  requirePermission('locations.manage'),
  validate({ params: idParamsSchema, body: updateLocationBodySchema }),
  locationController.update
);
