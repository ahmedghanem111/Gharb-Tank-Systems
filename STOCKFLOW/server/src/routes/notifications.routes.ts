import { Router } from 'express';
import * as notificationsController from '../controllers/notifications.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { notificationsQuerySchema } from '../validators/admin.validator.js';
import { idParamsSchema } from '../validators/common.validator.js';

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth, requirePermission('notifications.view'));

notificationsRouter.get(
  '/',
  validate({ query: notificationsQuerySchema }),
  notificationsController.list
);
notificationsRouter.post('/read-all', notificationsController.markAllRead);
notificationsRouter.post(
  '/:id/read',
  validate({ params: idParamsSchema }),
  notificationsController.markRead
);
