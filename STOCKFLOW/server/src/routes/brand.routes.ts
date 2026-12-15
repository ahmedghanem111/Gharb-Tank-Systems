import { Router } from 'express';
import * as brandController from '../controllers/brand.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createBrandBodySchema,
  listBrandsQuerySchema,
  updateBrandBodySchema,
} from '../validators/brand.validator.js';
import { idParamsSchema } from '../validators/common.validator.js';

export const brandRouter = Router();
brandRouter.use(requireAuth);

brandRouter.get(
  '/',
  requirePermission('categories.view'),
  validate({ query: listBrandsQuerySchema }),
  brandController.list
);
brandRouter.get(
  '/:id',
  requirePermission('categories.view'),
  validate({ params: idParamsSchema }),
  brandController.getById
);
brandRouter.post(
  '/',
  requirePermission('categories.manage'),
  validate({ body: createBrandBodySchema }),
  brandController.create
);
brandRouter.patch(
  '/:id',
  requirePermission('categories.manage'),
  validate({ params: idParamsSchema, body: updateBrandBodySchema }),
  brandController.update
);
