import { Router } from 'express';
import * as productController from '../controllers/product.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validator.js';
import {
  createProductBodySchema,
  listProductsQuerySchema,
  updateProductBodySchema,
} from '../validators/product.validator.js';

export const productRouter = Router();
productRouter.use(requireAuth);

productRouter.get(
  '/',
  requirePermission('products.view'),
  validate({ query: listProductsQuerySchema }),
  productController.list
);
productRouter.get(
  '/:id',
  requirePermission('products.view'),
  validate({ params: idParamsSchema }),
  productController.getById
);
productRouter.post(
  '/',
  requirePermission('products.create'),
  validate({ body: createProductBodySchema }),
  productController.create
);
productRouter.patch(
  '/:id',
  requirePermission('products.edit'),
  validate({ params: idParamsSchema, body: updateProductBodySchema }),
  productController.update
);
productRouter.post(
  '/:id/archive',
  requirePermission('products.archive'),
  validate({ params: idParamsSchema }),
  productController.archive
);
