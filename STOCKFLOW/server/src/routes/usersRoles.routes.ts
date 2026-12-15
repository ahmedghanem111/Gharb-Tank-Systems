import { Router } from 'express';
import * as usersRolesController from '../controllers/usersRoles.controller.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  auditListQuerySchema,
  createRoleBodySchema,
  createUserBodySchema,
  updateRoleBodySchema,
  updateUserBodySchema,
  userListQuerySchema,
} from '../validators/admin.validator.js';
import { idParamsSchema } from '../validators/common.validator.js';

export const userRouter = Router();
userRouter.use(requireAuth, requirePermission('users.manage'));
userRouter.get('/', validate({ query: userListQuerySchema }), usersRolesController.listUsers);
userRouter.post('/', validate({ body: createUserBodySchema }), usersRolesController.createUser);
userRouter.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateUserBodySchema }),
  usersRolesController.updateUser
);

export const roleRouter = Router();
roleRouter.use(requireAuth, requirePermission('users.manage'));
roleRouter.get('/', usersRolesController.listRoles);
roleRouter.post('/', validate({ body: createRoleBodySchema }), usersRolesController.createRole);
roleRouter.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateRoleBodySchema }),
  usersRolesController.updateRole
);

export const permissionRouter = Router();
permissionRouter.use(requireAuth, requirePermission('users.manage'));
permissionRouter.get('/', usersRolesController.listPermissions);

export const auditLogRouter = Router();
auditLogRouter.use(requireAuth, requirePermission('audit.view'));
auditLogRouter.get('/', validate({ query: auditListQuerySchema }), usersRolesController.listAuditLogs);
