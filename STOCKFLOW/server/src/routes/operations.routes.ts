import { Router } from 'express';
import * as grnController from '../controllers/goodsReceipt.controller.js';
import * as poController from '../controllers/purchaseOrder.controller.js';
import * as returnController from '../controllers/return.controller.js';
import * as adjustmentController from '../controllers/stockAdjustment.controller.js';
import * as countController from '../controllers/stockCount.controller.js';
import * as issueController from '../controllers/stockIssue.controller.js';
import * as transferController from '../controllers/stockTransfer.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validator.js';
import {
  adjustmentListQuerySchema,
  closeDiscrepancyBodySchema,
  createAdjustmentBodySchema,
  createGrnBodySchema,
  createIssueBodySchema,
  createPoBodySchema,
  createReturnBodySchema,
  createStockCountBodySchema,
  createTransferBodySchema,
  decideReturnBodySchema,
  grnListQuerySchema,
  idempotencyBodySchema,
  inspectGrnBodySchema,
  inspectReturnBodySchema,
  issueListQuerySchema,
  poListQuerySchema,
  reconcileCountBodySchema,
  recordPhysicalCountsBodySchema,
  recountBodySchema,
  receiveTransferBodySchema,
  returnListQuerySchema,
  reverseDocBodySchema,
  reverseIssueBodySchema,
  stockCountListQuerySchema,
  transferListQuerySchema,
  updatePoBodySchema,
} from '../validators/operations.validator.js';

export const purchaseOrderRouter = Router();
purchaseOrderRouter.use(requireAuth);
purchaseOrderRouter.get(
  '/',
  requirePermission('po.view'),
  validate({ query: poListQuerySchema }),
  poController.list
);
purchaseOrderRouter.get(
  '/:id',
  requirePermission('po.view'),
  validate({ params: idParamsSchema }),
  poController.getById
);
purchaseOrderRouter.post(
  '/',
  requirePermission('po.create'),
  validate({ body: createPoBodySchema }),
  poController.create
);
purchaseOrderRouter.patch(
  '/:id',
  requirePermission('po.create'),
  validate({ params: idParamsSchema, body: updatePoBodySchema }),
  poController.update
);
purchaseOrderRouter.post(
  '/:id/submit',
  requirePermission('po.create'),
  validate({ params: idParamsSchema }),
  poController.submit
);
purchaseOrderRouter.post(
  '/:id/approve',
  requirePermission('po.approve'),
  validate({ params: idParamsSchema }),
  poController.approve
);
purchaseOrderRouter.post(
  '/:id/cancel',
  requirePermission('po.approve'),
  validate({ params: idParamsSchema }),
  poController.cancel
);

export const goodsReceiptRouter = Router();
goodsReceiptRouter.use(requireAuth);
goodsReceiptRouter.get(
  '/',
  requirePermission('receiving.view'),
  validate({ query: grnListQuerySchema }),
  grnController.list
);
goodsReceiptRouter.get(
  '/:id',
  requirePermission('receiving.view'),
  validate({ params: idParamsSchema }),
  grnController.getById
);
goodsReceiptRouter.post(
  '/',
  requirePermission('receiving.manage'),
  validate({ body: createGrnBodySchema }),
  grnController.create
);
goodsReceiptRouter.post(
  '/:id/inspect',
  requirePermission('receiving.manage'),
  validate({ params: idParamsSchema, body: inspectGrnBodySchema }),
  grnController.inspect
);
goodsReceiptRouter.post(
  '/:id/post',
  requirePermission('receiving.manage'),
  validate({ params: idParamsSchema, body: idempotencyBodySchema }),
  grnController.post
);
goodsReceiptRouter.post(
  '/:id/cancel',
  requirePermission('receiving.manage'),
  validate({ params: idParamsSchema }),
  grnController.cancel
);

export const stockIssueRouter = Router();
stockIssueRouter.use(requireAuth);
stockIssueRouter.get(
  '/',
  requirePermission('issues.view'),
  validate({ query: issueListQuerySchema }),
  issueController.list
);
stockIssueRouter.get(
  '/:id',
  requirePermission('issues.view'),
  validate({ params: idParamsSchema }),
  issueController.getById
);
stockIssueRouter.post(
  '/',
  requirePermission('issues.manage'),
  validate({ body: createIssueBodySchema }),
  issueController.create
);
stockIssueRouter.post(
  '/:id/submit',
  requirePermission('issues.manage'),
  validate({ params: idParamsSchema }),
  issueController.submit
);
stockIssueRouter.post(
  '/:id/approve',
  requirePermission('issues.approve'),
  validate({ params: idParamsSchema }),
  issueController.approve
);
stockIssueRouter.post(
  '/:id/post',
  requirePermission('issues.manage'),
  validate({ params: idParamsSchema, body: idempotencyBodySchema }),
  issueController.post
);
stockIssueRouter.post(
  '/:id/cancel',
  requirePermission('issues.manage'),
  validate({ params: idParamsSchema }),
  issueController.cancel
);
stockIssueRouter.post(
  '/:id/reverse',
  requirePermission('issues.approve'),
  validate({ params: idParamsSchema, body: reverseIssueBodySchema }),
  issueController.reverse
);

export const stockTransferRouter = Router();
stockTransferRouter.use(requireAuth);
stockTransferRouter.get(
  '/',
  requirePermission('transfers.view'),
  validate({ query: transferListQuerySchema }),
  transferController.list
);
stockTransferRouter.get(
  '/:id',
  requirePermission('transfers.view'),
  validate({ params: idParamsSchema }),
  transferController.getById
);
stockTransferRouter.post(
  '/',
  requirePermission('transfers.create'),
  validate({ body: createTransferBodySchema }),
  transferController.create
);
stockTransferRouter.post(
  '/:id/submit',
  requirePermission('transfers.create'),
  validate({ params: idParamsSchema }),
  transferController.submit
);
stockTransferRouter.post(
  '/:id/approve',
  requirePermission('transfers.approve'),
  validate({ params: idParamsSchema }),
  transferController.approve
);
stockTransferRouter.post(
  '/:id/dispatch',
  requirePermission('transfers.create'),
  validate({ params: idParamsSchema, body: idempotencyBodySchema }),
  transferController.dispatch
);
stockTransferRouter.post(
  '/:id/receive',
  requirePermission('transfers.create'),
  validate({ params: idParamsSchema, body: receiveTransferBodySchema }),
  transferController.receive
);
stockTransferRouter.post(
  '/:id/close-discrepancy',
  requirePermission('transfers.approve'),
  validate({ params: idParamsSchema, body: closeDiscrepancyBodySchema }),
  transferController.closeDiscrepancy
);
stockTransferRouter.post(
  '/:id/reverse',
  requirePermission('transfers.approve'),
  validate({ params: idParamsSchema, body: reverseDocBodySchema }),
  transferController.reverse
);
stockTransferRouter.post(
  '/:id/cancel',
  requirePermission('transfers.approve'),
  validate({ params: idParamsSchema }),
  transferController.cancel
);

export const stockAdjustmentRouter = Router();
stockAdjustmentRouter.use(requireAuth);
stockAdjustmentRouter.get(
  '/',
  requirePermission('adjustments.view'),
  validate({ query: adjustmentListQuerySchema }),
  adjustmentController.list
);
stockAdjustmentRouter.get(
  '/:id',
  requirePermission('adjustments.view'),
  validate({ params: idParamsSchema }),
  adjustmentController.getById
);
stockAdjustmentRouter.post(
  '/',
  requirePermission('adjustments.create'),
  validate({ body: createAdjustmentBodySchema }),
  adjustmentController.create
);
stockAdjustmentRouter.post(
  '/:id/submit',
  requirePermission('adjustments.create'),
  validate({ params: idParamsSchema }),
  adjustmentController.submit
);
stockAdjustmentRouter.post(
  '/:id/approve',
  requirePermission('adjustments.approve'),
  validate({ params: idParamsSchema }),
  adjustmentController.approve
);
stockAdjustmentRouter.post(
  '/:id/post',
  requirePermission('adjustments.approve'),
  validate({ params: idParamsSchema, body: idempotencyBodySchema }),
  adjustmentController.post
);
stockAdjustmentRouter.post(
  '/:id/reverse',
  requirePermission('adjustments.approve'),
  validate({ params: idParamsSchema, body: reverseDocBodySchema }),
  adjustmentController.reverse
);
stockAdjustmentRouter.post(
  '/:id/cancel',
  requirePermission('adjustments.approve'),
  validate({ params: idParamsSchema }),
  adjustmentController.cancel
);

export const stockCountRouter = Router();
stockCountRouter.use(requireAuth);
stockCountRouter.get(
  '/',
  requirePermission('stocktaking.view'),
  validate({ query: stockCountListQuerySchema }),
  countController.list
);
stockCountRouter.get(
  '/:id',
  requirePermission('stocktaking.view'),
  validate({ params: idParamsSchema }),
  countController.getById
);
stockCountRouter.post(
  '/',
  requirePermission('stocktaking.manage'),
  validate({ body: createStockCountBodySchema }),
  countController.create
);
stockCountRouter.post(
  '/:id/counts',
  requirePermission('stocktaking.manage'),
  validate({ params: idParamsSchema, body: recordPhysicalCountsBodySchema }),
  countController.recordCounts
);
stockCountRouter.post(
  '/:id/submit',
  requirePermission('stocktaking.manage'),
  validate({ params: idParamsSchema }),
  countController.submit
);
stockCountRouter.post(
  '/:id/recount',
  requirePermission('stocktaking.approve'),
  validate({ params: idParamsSchema, body: recountBodySchema }),
  countController.requestRecount
);
stockCountRouter.post(
  '/:id/approve',
  requirePermission('stocktaking.approve'),
  validate({ params: idParamsSchema }),
  countController.approve
);
stockCountRouter.post(
  '/:id/reconcile',
  requirePermission('stocktaking.approve'),
  validate({ params: idParamsSchema, body: reconcileCountBodySchema }),
  countController.reconcile
);
stockCountRouter.post(
  '/:id/cancel',
  requirePermission('stocktaking.approve'),
  validate({ params: idParamsSchema }),
  countController.cancel
);

export const returnRouter = Router();
returnRouter.use(requireAuth);
returnRouter.get(
  '/',
  requirePermission('returns.view'),
  validate({ query: returnListQuerySchema }),
  returnController.list
);
returnRouter.get(
  '/:id',
  requirePermission('returns.view'),
  validate({ params: idParamsSchema }),
  returnController.getById
);
returnRouter.post(
  '/',
  requirePermission('returns.manage'),
  validate({ body: createReturnBodySchema }),
  returnController.create
);
returnRouter.post(
  '/:id/submit',
  requirePermission('returns.manage'),
  validate({ params: idParamsSchema }),
  returnController.submit
);
returnRouter.post(
  '/:id/inspect',
  requirePermission('returns.manage'),
  validate({ params: idParamsSchema, body: inspectReturnBodySchema }),
  returnController.inspect
);
returnRouter.post(
  '/:id/decide',
  requirePermission('returns.manage'),
  validate({ params: idParamsSchema, body: decideReturnBodySchema }),
  returnController.decide
);
returnRouter.post(
  '/:id/post',
  requirePermission('returns.manage'),
  validate({ params: idParamsSchema, body: idempotencyBodySchema }),
  returnController.post
);
returnRouter.post(
  '/:id/reverse',
  requirePermission('returns.manage'),
  validate({ params: idParamsSchema, body: reverseDocBodySchema }),
  returnController.reverse
);
returnRouter.post(
  '/:id/cancel',
  requirePermission('returns.manage'),
  validate({ params: idParamsSchema }),
  returnController.cancel
);
