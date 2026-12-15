import { Router } from 'express';
import * as inventoryController from '../controllers/inventory.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listMovementsQuerySchema } from '../validators/inventory.validator.js';
import { dashboardRouter, reportsRouter } from './analytics.routes.js';
import { authRouter } from './auth.routes.js';
import { brandRouter } from './brand.routes.js';
import { categoryRouter } from './category.routes.js';
import { healthRouter } from './health.routes.js';
import { inventoryRouter } from './inventory.routes.js';
import { locationRouter } from './location.routes.js';
import { notificationsRouter } from './notifications.routes.js';
import {
  goodsReceiptRouter,
  purchaseOrderRouter,
  returnRouter,
  stockAdjustmentRouter,
  stockCountRouter,
  stockIssueRouter,
  stockTransferRouter,
} from './operations.routes.js';
import { branchRouter, companyRouter, unitRouter } from './org.routes.js';
import { productRouter } from './product.routes.js';
import { settingsRouter } from './settings.routes.js';
import { supplierRouter } from './supplier.routes.js';
import { batchRouter, serialRouter } from './tracking.routes.js';
import { auditLogRouter, permissionRouter, roleRouter, userRouter } from './usersRoles.routes.js';
import { warehouseRouter } from './warehouse.routes.js';

export const v1Router = Router();

v1Router.use('/health', healthRouter);
v1Router.use('/auth', authRouter);

v1Router.use('/companies', companyRouter);
v1Router.use('/branches', branchRouter);
v1Router.use('/units', unitRouter);

v1Router.use('/products', productRouter);
v1Router.use('/categories', categoryRouter);
v1Router.use('/brands', brandRouter);
v1Router.use('/warehouses', warehouseRouter);
v1Router.use('/locations', locationRouter);
v1Router.use('/suppliers', supplierRouter);

v1Router.use('/inventory', inventoryRouter);
v1Router.get(
  '/stock-movements',
  requireAuth,
  requirePermission('movements.view'),
  validate({ query: listMovementsQuerySchema }),
  inventoryController.listMovements
);
v1Router.use('/batches', batchRouter);
v1Router.use('/serials', serialRouter);

v1Router.use('/purchase-orders', purchaseOrderRouter);
v1Router.use('/goods-receipts', goodsReceiptRouter);
v1Router.use('/stock-issues', stockIssueRouter);
v1Router.use('/stock-transfers', stockTransferRouter);
v1Router.use('/stock-adjustments', stockAdjustmentRouter);
v1Router.use('/stock-counts', stockCountRouter);
v1Router.use('/returns', returnRouter);

v1Router.use('/dashboard', dashboardRouter);
v1Router.use('/reports', reportsRouter);
v1Router.use('/notifications', notificationsRouter);

v1Router.use('/users', userRouter);
v1Router.use('/roles', roleRouter);
v1Router.use('/permissions', permissionRouter);
v1Router.use('/audit-logs', auditLogRouter);
v1Router.use('/settings', settingsRouter);
