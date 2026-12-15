import { Router } from 'express';
import * as inventoryController from '../controllers/inventory.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validator.js';
import {
  listBalancesQuerySchema,
  listMovementsQuerySchema,
  listReservationsQuerySchema,
  postStockTransactionBodySchema,
  releaseReservationBodySchema,
  reserveStockBodySchema,
  reverseStockTransactionBodySchema,
} from '../validators/inventory.validator.js';

export const inventoryRouter = Router();
inventoryRouter.use(requireAuth);

inventoryRouter.get(
  '/balances',
  requirePermission('inventory.view'),
  validate({ query: listBalancesQuerySchema }),
  inventoryController.listBalances
);
inventoryRouter.get(
  '/movements',
  requirePermission('movements.view'),
  validate({ query: listMovementsQuerySchema }),
  inventoryController.listMovements
);
inventoryRouter.post(
  '/post',
  requirePermission('inventory.post'),
  validate({ body: postStockTransactionBodySchema }),
  inventoryController.postTransaction
);
inventoryRouter.post(
  '/reversals',
  requirePermission('inventory.reverse'),
  validate({ body: reverseStockTransactionBodySchema }),
  inventoryController.reverseTransaction
);
inventoryRouter.get(
  '/reservations',
  requirePermission('inventory.view'),
  validate({ query: listReservationsQuerySchema }),
  inventoryController.listReservations
);
inventoryRouter.post(
  '/reservations',
  requirePermission('inventory.reserve'),
  validate({ body: reserveStockBodySchema }),
  inventoryController.createReservation
);
inventoryRouter.post(
  '/reservations/:id/release',
  requirePermission('inventory.reserve'),
  validate({ params: idParamsSchema, body: releaseReservationBodySchema }),
  inventoryController.releaseReservation
);
