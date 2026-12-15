import type { FilterQuery } from 'mongoose';
import { AuditLogModel, type IAuditLog } from '../models/AuditLog.model.js';
import { PermissionModel } from '../models/Permission.model.js';
import { RefreshSessionModel } from '../models/RefreshSession.model.js';
import { RoleModel, type IRole } from '../models/Role.model.js';
import { UserModel, type IUser } from '../models/User.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { hashPassword, syncPermissionsAndDefaultRoles } from './auth.service.js';

export async function listUsers(query: Record<string, unknown>, companyId: string) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['fullName', 'email', 'status', 'createdAt'],
    'createdAt'
  );
  const filter: FilterQuery<IUser> = { companyId };
  if (query.status) filter.status = query.status;
  if (query.roleId) filter.roleId = query.roleId;
  if (search) {
    filter.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { fullNameAr: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }
  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .populate('roleId', 'name nameAr')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    UserModel.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function createUser(
  companyId: string,
  payload: {
    fullName: string;
    fullNameAr: string;
    email: string;
    password: string;
    roleId: string;
    branchId?: string;
    scopeType: 'company' | 'branch' | 'warehouse';
    scopedWarehouseIds?: string[];
  },
  actor: AuditActor
) {
  const role = await RoleModel.findOne({ _id: payload.roleId, companyId }).lean();
  if (!role) throw new BadRequestError('Invalid role for this company');

  const email = payload.email.trim().toLowerCase();
  const exists = await UserModel.findOne({ email }).lean();
  if (exists) throw new ConflictError('A user with this email already exists');

  const passwordHash = await hashPassword(payload.password);
  const created = await UserModel.create({
    companyId,
    branchId: payload.branchId,
    fullName: payload.fullName,
    fullNameAr: payload.fullNameAr,
    email,
    passwordHash,
    roleId: payload.roleId,
    scopeType: payload.scopeType,
    scopedWarehouseIds: payload.scopedWarehouseIds ?? [],
    status: 'active',
  });

  await recordAuditEvent({
    companyId,
    actor,
    action: 'CREATE_USER',
    module: 'Users',
    recordLabel: email,
    newValues: { roleId: payload.roleId, scopeType: payload.scopeType },
    outcome: 'success',
  });

  const safe = created.toObject();
  delete safe.passwordHash;
  return safe;
}

export async function updateUser(
  id: string,
  companyId: string,
  payload: Record<string, unknown>,
  actor: AuditActor
) {
  const user = await UserModel.findOne({ _id: id, companyId });
  if (!user) throw new NotFoundError('User');

  if (payload.roleId) {
    const role = await RoleModel.findOne({ _id: payload.roleId, companyId }).lean();
    if (!role) throw new BadRequestError('Invalid role for this company');
  }

  const prev = {
    roleId: String(user.roleId),
    scopeType: user.scopeType,
    status: user.status,
  };

  Object.assign(user, payload);
  await user.save();

  if (user.status === 'inactive') {
    await RefreshSessionModel.updateMany(
      { userId: user._id, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
  }

  await recordAuditEvent({
    companyId,
    actor,
    action: 'UPDATE_USER',
    module: 'Users',
    recordLabel: user.email,
    previousValues: prev,
    newValues: { roleId: String(user.roleId), scopeType: user.scopeType, status: user.status },
    outcome: 'success',
  });

  const safe = user.toObject();
  delete safe.passwordHash;
  return safe;
}

export async function listRoles(companyId: string) {
  let roles = await RoleModel.find({ companyId }).sort({ isSystem: -1, name: 1 }).lean();
  if (roles.length === 0) {
    await syncPermissionsAndDefaultRoles(companyId);
    roles = await RoleModel.find({ companyId }).sort({ isSystem: -1, name: 1 }).lean();
  }
  return roles;
}

export async function createRole(
  companyId: string,
  payload: { name: string; nameAr: string; description?: string; descriptionAr?: string; permissions: string[] },
  actor: AuditActor
) {
  const created = await RoleModel.create({
    ...payload,
    companyId,
    isSystem: false,
  });
  await recordAuditEvent({
    companyId,
    actor,
    action: 'CREATE_ROLE',
    module: 'Roles',
    recordLabel: created.name,
    newValues: { permissionsCount: created.permissions.length },
    outcome: 'success',
  });
  return created.toObject();
}

export async function updateRole(
  id: string,
  companyId: string,
  payload: Partial<Pick<IRole, 'name' | 'nameAr' | 'description' | 'descriptionAr' | 'permissions'>>,
  actor: AuditActor
) {
  const role = await RoleModel.findOne({ _id: id, companyId });
  if (!role) throw new NotFoundError('Role');
  if (role.isSystem && payload.name && payload.name !== role.name) {
    throw new BadRequestError('System role name cannot be changed');
  }

  const prevCount = role.permissions.length;
  Object.assign(role, payload);
  await role.save();

  await recordAuditEvent({
    companyId,
    actor,
    action: 'UPDATE_ROLE',
    module: 'Roles',
    recordLabel: role.name,
    previousValues: { permissionsCount: prevCount },
    newValues: { permissionsCount: role.permissions.length },
    outcome: 'success',
  });
  return role.toObject();
}

export async function listPermissions() {
  return PermissionModel.find().sort({ group: 1, key: 1 }).lean();
}

export async function listAuditLogs(query: Record<string, unknown>, companyId: string) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['timestamp', 'module', 'action', 'outcome'],
    'timestamp'
  );
  const filter: FilterQuery<IAuditLog> = { companyId };
  if (query.module) filter.module = query.module;
  if (query.outcome) filter.outcome = query.outcome;
  if (search) {
    filter.$or = [
      { userName: { $regex: search, $options: 'i' } },
      { action: { $regex: search, $options: 'i' } },
      { recordLabel: { $regex: search, $options: 'i' } },
      { referenceNumber: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    AuditLogModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    AuditLogModel.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}
