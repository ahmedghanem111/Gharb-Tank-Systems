import { Router } from 'express';
import * as analyticsController from '../controllers/analytics.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { dashboardQuerySchema, reportQuerySchema } from '../validators/operations.validator.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth, requirePermission('dashboard.view'));
dashboardRouter.get(
  '/summary',
  validate({ query: dashboardQuerySchema }),
  analyticsController.dashboardSummary
);

export const reportsRouter = Router();
reportsRouter.use(requireAuth);
reportsRouter.get(
  '/:type/export',
  requirePermission('reports.view', 'reports.export'),
  validate({ query: reportQuerySchema }),
  analyticsController.exportReport
);
reportsRouter.get(
  '/:type',
  requirePermission('reports.view'),
  validate({ query: reportQuerySchema }),
  analyticsController.runReport
);
