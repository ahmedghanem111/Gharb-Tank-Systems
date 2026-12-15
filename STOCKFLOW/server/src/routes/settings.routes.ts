import { Router } from 'express';
import * as settingsController from '../controllers/settings.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  settingsQuerySchema,
  updateSettingsBodySchema,
} from '../validators/settings.validator.js';

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.get('/', validate({ query: settingsQuerySchema }), settingsController.get);
settingsRouter.put(
  '/',
  requirePermission('settings.manage'),
  validate({ body: updateSettingsBodySchema }),
  settingsController.upsert
);
