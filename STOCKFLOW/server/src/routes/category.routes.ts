import { Router } from 'express';
import * as categoryController from '../controllers/category.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createCategoryBodySchema,
  listCategoriesQuerySchema,
  updateCategoryBodySchema,
} from '../validators/category.validator.js';
import { idParamsSchema } from '../validators/common.validator.js';

export const categoryRouter = Router();
categoryRouter.use(requireAuth);

categoryRouter.get(
  '/',
  requirePermission('categories.view'),
  validate({ query: listCategoriesQuerySchema }),
  categoryController.list
);
categoryRouter.get(
  '/:id',
  requirePermission('categories.view'),
  validate({ params: idParamsSchema }),
  categoryController.getById
);
categoryRouter.post(
  '/',
  requirePermission('categories.manage'),
  validate({ body: createCategoryBodySchema }),
  categoryController.create
);
categoryRouter.patch(
  '/:id',
  requirePermission('categories.manage'),
  validate({ params: idParamsSchema, body: updateCategoryBodySchema }),
  categoryController.update
);
