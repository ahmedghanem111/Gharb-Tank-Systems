import { Router } from 'express';
import * as orgController from '../controllers/org.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  branchListQuerySchema,
  companyListQuerySchema,
  createBranchBodySchema,
  createCompanyBodySchema,
  createUnitBodySchema,
  unitListQuerySchema,
  updateBranchBodySchema,
  updateCompanyBodySchema,
  updateUnitBodySchema,
} from '../validators/admin.validator.js';
import { idParamsSchema } from '../validators/common.validator.js';

export const companyRouter = Router();
companyRouter.use(requireAuth);
companyRouter.get('/', validate({ query: companyListQuerySchema }), orgController.listCompanies);
companyRouter.post(
  '/',
  requirePermission('org.manage'),
  validate({ body: createCompanyBodySchema }),
  orgController.createCompany
);
companyRouter.patch(
  '/:id',
  requirePermission('org.manage'),
  validate({ params: idParamsSchema, body: updateCompanyBodySchema }),
  orgController.updateCompany
);

export const branchRouter = Router();
branchRouter.use(requireAuth);
branchRouter.get('/', validate({ query: branchListQuerySchema }), orgController.listBranches);
branchRouter.post(
  '/',
  requirePermission('org.manage'),
  validate({ body: createBranchBodySchema }),
  orgController.createBranch
);
branchRouter.patch(
  '/:id',
  requirePermission('org.manage'),
  validate({ params: idParamsSchema, body: updateBranchBodySchema }),
  orgController.updateBranch
);

export const unitRouter = Router();
unitRouter.use(requireAuth);
unitRouter.get(
  '/',
  requirePermission('units.view'),
  validate({ query: unitListQuerySchema }),
  orgController.listUnits
);
unitRouter.post(
  '/',
  requirePermission('units.manage'),
  validate({ body: createUnitBodySchema }),
  orgController.createUnit
);
unitRouter.patch(
  '/:id',
  requirePermission('units.manage'),
  validate({ params: idParamsSchema, body: updateUnitBodySchema }),
  orgController.updateUnit
);
