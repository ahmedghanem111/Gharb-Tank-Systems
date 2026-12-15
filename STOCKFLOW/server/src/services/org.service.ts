import type { FilterQuery } from 'mongoose';
import { BranchModel, type IBranch } from '../models/Branch.model.js';
import { CompanyModel, type ICompany } from '../models/Company.model.js';
import { ProductModel } from '../models/Product.model.js';
import { UnitModel, type IUnit } from '../models/Unit.model.js';
import { BadRequestError, NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { syncPermissionsAndDefaultRoles } from './auth.service.js';

export async function listCompanies(query: Record<string, unknown>, scopedCompanyId?: string, isSuperAdmin = false) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['code', 'name', 'status', 'createdAt'],
    'code'
  );
  const filter: FilterQuery<ICompany> = {};
  if (!isSuperAdmin && scopedCompanyId) filter._id = scopedCompanyId;
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { nameAr: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
    ];
  }
  const [items, total] = await Promise.all([
    CompanyModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    CompanyModel.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function createCompany(payload: Record<string, unknown>, actor: AuditActor) {
  const created = await CompanyModel.create(payload);
  await syncPermissionsAndDefaultRoles(String(created._id));
  await recordAuditEvent({
    companyId: String(created._id),
    actor,
    action: 'CREATE_COMPANY',
    module: 'Organization',
    recordLabel: `${created.code} — ${created.name}`,
    outcome: 'success',
  });
  return created.toObject();
}

export async function updateCompany(id: string, payload: Record<string, unknown>, actor: AuditActor) {
  const existing = await CompanyModel.findById(id);
  if (!existing) throw new NotFoundError('Company');
  Object.assign(existing, payload);
  await existing.save();
  await recordAuditEvent({
    companyId: String(existing._id),
    actor,
    action: 'UPDATE_COMPANY',
    module: 'Organization',
    recordLabel: `${existing.code} — ${existing.name}`,
    outcome: 'success',
  });
  return existing.toObject();
}

export async function listBranches(query: Record<string, unknown>, companyId: string) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['code', 'name', 'status', 'createdAt'],
    'code'
  );
  const filter: FilterQuery<IBranch> = { companyId };
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { nameAr: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
    ];
  }
  const [items, total] = await Promise.all([
    BranchModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    BranchModel.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function createBranch(companyId: string, payload: Record<string, unknown>, actor: AuditActor) {
  const created = await BranchModel.create({ ...payload, companyId });
  await recordAuditEvent({
    companyId,
    actor,
    action: 'CREATE_BRANCH',
    module: 'Organization',
    recordLabel: `${created.code} — ${created.name}`,
    outcome: 'success',
  });
  return created.toObject();
}

export async function updateBranch(
  id: string,
  companyId: string,
  payload: Record<string, unknown>,
  actor: AuditActor
) {
  const existing = await BranchModel.findOne({ _id: id, companyId });
  if (!existing) throw new NotFoundError('Branch');
  Object.assign(existing, payload);
  await existing.save();
  await recordAuditEvent({
    companyId,
    actor,
    action: 'UPDATE_BRANCH',
    module: 'Organization',
    recordLabel: `${existing.code} — ${existing.name}`,
    outcome: 'success',
  });
  return existing.toObject();
}

export async function listUnits(query: Record<string, unknown>, companyId: string) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['code', 'name', 'status', 'createdAt'],
    'code'
  );
  const filter: FilterQuery<IUnit> = { companyId };
  if (query.status) filter.status = query.status;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { nameAr: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
    ];
  }
  const [items, total] = await Promise.all([
    UnitModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    UnitModel.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function createUnit(companyId: string, payload: Record<string, unknown>, actor: AuditActor) {
  const created = await UnitModel.create({ ...payload, companyId });
  await recordAuditEvent({
    companyId,
    actor,
    action: 'CREATE_UNIT',
    module: 'Units',
    recordLabel: `${created.code} — ${created.name}`,
    outcome: 'success',
  });
  return created.toObject();
}

export async function updateUnit(
  id: string,
  companyId: string,
  payload: Record<string, unknown>,
  actor: AuditActor
) {
  const existing = await UnitModel.findOne({ _id: id, companyId });
  if (!existing) throw new NotFoundError('Unit');
  if (payload.status === 'inactive') {
    const linked = await ProductModel.countDocuments({ companyId, unitId: existing._id, status: 'active' });
    if (linked > 0) {
      throw new BadRequestError('Cannot deactivate unit assigned to active products');
    }
  }
  Object.assign(existing, payload);
  await existing.save();
  await recordAuditEvent({
    companyId,
    actor,
    action: 'UPDATE_UNIT',
    module: 'Units',
    recordLabel: `${existing.code} — ${existing.name}`,
    outcome: 'success',
  });
  return existing.toObject();
}
