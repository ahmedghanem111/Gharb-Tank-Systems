import { Router } from 'express';
import * as trackingController from '../controllers/tracking.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  batchesQuerySchema,
  serialsQuerySchema,
  updateBatchStatusBodySchema,
} from '../validators/admin.validator.js';
import { idParamsSchema } from '../validators/common.validator.js';

export const batchRouter = Router();
batchRouter.use(requireAuth);
batchRouter.get(
  '/',
  requirePermission('inventory.view'),
  validate({ query: batchesQuerySchema }),
  trackingController.listBatches
);
batchRouter.patch(
  '/:id/status',
  requirePermission('inventory.post'),
  validate({ params: idParamsSchema, body: updateBatchStatusBodySchema }),
  trackingController.updateBatchStatus
);

export const serialRouter = Router();
serialRouter.use(requireAuth);
serialRouter.get(
  '/',
  requirePermission('inventory.view'),
  validate({ query: serialsQuerySchema }),
  trackingController.listSerials
);
