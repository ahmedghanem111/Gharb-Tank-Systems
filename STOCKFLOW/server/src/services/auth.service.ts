import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { CompanyModel } from '../models/Company.model.js';
import { PermissionModel } from '../models/Permission.model.js';
import { RefreshSessionModel } from '../models/RefreshSession.model.js';
import { RoleModel } from '../models/Role.model.js';
import { StoreSettingsModel } from '../models/StoreSettings.model.js';
import { UserModel } from '../models/User.model.js';
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '../utils/AppError.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { sendPasswordOtpEmail } from './email.service.js';
import { DEFAULT_ROLE_TEMPLATES, PERMISSIONS_CATALOG } from './permissionsCatalog.js';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 6 : 10;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const PASSWORD_OTP_TTL_MS = 10 * 60 * 1000;

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function hashOtp(otp: string): string {
  return crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(otp).digest('hex');
}

function generateOtp(): string {
  return crypto.randomInt(100_000, 1_000_000).toString();
}

function isOtpValid(otp: string, storedHash?: string, expiresAt?: Date): boolean {
  if (!storedHash || !expiresAt || expiresAt <= new Date()) return false;
  const providedHash = Buffer.from(hashOtp(otp), 'hex');
  const expectedHash = Buffer.from(storedHash, 'hex');
  return providedHash.length === expectedHash.length && crypto.timingSafeEqual(providedHash, expectedHash);
}

function developmentOtp(otp: string, emailSent: boolean) {
  return !emailSent && env.NODE_ENV !== 'production' ? { devOtp: otp } : {};
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function signAccessToken(userId: string, companyId: string, roleId: string): string {
  return jwt.sign(
    { sub: userId, companyId, roleId },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN } as SignOptions
  );
}

export async function syncPermissionsAndDefaultRoles(companyId: string) {
  await Promise.all(
    PERMISSIONS_CATALOG.map((p) =>
      PermissionModel.findOneAndUpdate(
        { key: p.key },
        { $set: p },
        { upsert: true, new: true }
      )
    )
  );

  const allPerms = await PermissionModel.find().lean();
  const permIdByKey = new Map(allPerms.map((p) => [p.key, p._id]));

  const roles = [];
  for (const tmpl of DEFAULT_ROLE_TEMPLATES) {
    const permissionIds = tmpl.permissions
      .map((k) => permIdByKey.get(k))
      .filter(Boolean);
    const role = await RoleModel.findOneAndUpdate(
      { companyId, name: tmpl.name },
      {
        $setOnInsert: {
          companyId,
          name: tmpl.name,
          nameAr: tmpl.nameAr,
          description: tmpl.description,
          descriptionAr: tmpl.descriptionAr,
          permissions: tmpl.permissions,
          permissionIds,
          isSystem: Boolean(tmpl.isSystem),
        },
      },
      { upsert: true, new: true }
    );
    roles.push(role);
  }
  return roles;
}

/**
 * Safe one-time system initialization when no users exist yet.
 * Never alters or resets an already initialized database.
 */
export async function bootstrapInitialAdmin(input: {
  companyCode: string;
  companyName: string;
  companyNameAr: string;
  fullName: string;
  fullNameAr: string;
  email: string;
  password: string;
}) {
  const existingUserCount = await UserModel.countDocuments();
  if (existingUserCount > 0) {
    throw new ConflictError('System is already initialized. Use admin user management to create accounts.');
  }

  let company = await CompanyModel.findOne({ code: input.companyCode.trim().toUpperCase() });
  if (!company) {
    company = await CompanyModel.create({
      code: input.companyCode.trim().toUpperCase(),
      name: input.companyName,
      nameAr: input.companyNameAr,
      defaultCurrency: 'USD',
      status: 'active',
    });
  }

  await StoreSettingsModel.findOneAndUpdate(
    { companyId: company._id },
    {
      $setOnInsert: {
        companyId: company._id,
        companyName: company.name,
        companyNameAr: company.nameAr,
        currency: 'USD',
      },
    },
    { upsert: true, new: true }
  );

  const roles = await syncPermissionsAndDefaultRoles(String(company._id));
  const superAdminRole = roles.find((r) => r.name === 'Super Admin') ?? roles[0];

  const passwordHash = await hashPassword(input.password);
  const user = await UserModel.create({
    companyId: company._id,
    fullName: input.fullName,
    fullNameAr: input.fullNameAr,
    email: input.email.trim().toLowerCase(),
    passwordHash,
    roleId: superAdminRole._id,
    scopeType: 'company',
    scopedWarehouseIds: [],
    status: 'active',
  });

  await recordAuditEvent({
    companyId: String(company._id),
    actor: {
      actorType: 'authenticated_user',
      userId: String(user._id),
      label: user.fullName,
    },
    action: 'BOOTSTRAP_SYSTEM',
    module: 'Auth',
    recordLabel: user.email,
    outcome: 'success',
  });

  return {
    company: company.toObject(),
    user: {
      id: String(user._id),
      fullName: user.fullName,
      fullNameAr: user.fullNameAr,
      email: user.email,
      roleName: superAdminRole.name,
    },
  };
}

export async function loginWithPassword(params: {
  email: string;
  password: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const email = params.email.trim().toLowerCase();
  const user = await UserModel.findOne({ email }).select('+passwordHash');

  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  if (user.status !== 'active') {
    await recordAuditEvent({
      companyId: String(user.companyId),
      actor: { actorType: 'authenticated_user', userId: String(user._id), label: user.fullName, ipAddress: params.ipAddress },
      action: 'LOGIN_FAILED_INACTIVE',
      module: 'Auth',
      recordLabel: user.email,
      outcome: 'denied',
    });
    throw new UnauthorizedError('Account is deactivated. Contact your administrator.');
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    throw new UnauthorizedError('Account temporarily locked due to repeated failed login attempts.');
  }

  if (!user.passwordHash || !(await verifyPassword(params.password, user.passwordHash))) {
    user.failedLoginAttempts = (user.failedLoginAttempts ?? 0) + 1;
    if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
      user.lockedUntil = new Date(Date.now() + LOCK_DURATION_MS);
    }
    await user.save();

    await recordAuditEvent({
      companyId: String(user.companyId),
      actor: { actorType: 'authenticated_user', userId: String(user._id), label: user.fullName, ipAddress: params.ipAddress },
      action: 'LOGIN_FAILED',
      module: 'Auth',
      recordLabel: user.email,
      newValues: { failedAttempts: user.failedLoginAttempts },
      outcome: 'failed',
    });
    throw new UnauthorizedError('Invalid email or password');
  }

  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  user.lastActiveAt = new Date();
  await user.save();

  const role = await RoleModel.findById(user.roleId).lean();
  if (!role) throw new UnauthorizedError('Assigned role not found');

  const rawRefresh = crypto.randomBytes(48).toString('hex');
  const tokenHash = sha256(rawRefresh);
  const familyId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 86400_000);

  await RefreshSessionModel.create({
    userId: user._id,
    companyId: user.companyId,
    tokenHash,
    familyId,
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
    expiresAt,
  });

  const accessToken = signAccessToken(String(user._id), String(user.companyId), String(role._id));

  await recordAuditEvent({
    companyId: String(user.companyId),
    actor: { actorType: 'authenticated_user', userId: String(user._id), label: user.fullName, ipAddress: params.ipAddress },
    action: 'LOGIN_SUCCESS',
    module: 'Auth',
    recordLabel: user.email,
    outcome: 'success',
  });

  return {
    accessToken,
    refreshToken: rawRefresh,
    expiresAt,
    user: {
      id: String(user._id),
      companyId: String(user.companyId),
      branchId: user.branchId ? String(user.branchId) : undefined,
      fullName: user.fullName,
      fullNameAr: user.fullNameAr,
      email: user.email,
      scopeType: user.scopeType,
      scopedWarehouseIds: user.scopedWarehouseIds.map(String),
      role: {
        id: String(role._id),
        name: role.name,
        nameAr: role.nameAr,
        permissions: role.permissions,
      },
    },
  };
}

export async function rotateRefreshToken(params: {
  refreshToken: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const tokenHash = sha256(params.refreshToken);
  const session = await RefreshSessionModel.findOne({ tokenHash });

  if (!session) {
    throw new UnauthorizedError('Invalid refresh session');
  }

  // Reuse detection: if a rotated/revoked token is presented, revoke entire family
  if (session.revokedAt) {
    await RefreshSessionModel.updateMany(
      { familyId: session.familyId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
    throw new UnauthorizedError('Refresh token reuse detected; all sessions in family revoked');
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    session.revokedAt = new Date();
    await session.save();
    throw new UnauthorizedError('Refresh session expired');
  }

  const user = await UserModel.findById(session.userId).lean();
  if (!user || user.status !== 'active') {
    throw new UnauthorizedError('User account inactive');
  }
  const role = await RoleModel.findById(user.roleId).lean();
  if (!role) {
    throw new UnauthorizedError('Role not found');
  }

  const nextRaw = crypto.randomBytes(48).toString('hex');
  const nextHash = sha256(nextRaw);

  session.revokedAt = new Date();
  session.replacedByHash = nextHash;
  await session.save();

  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 86400_000);
  await RefreshSessionModel.create({
    userId: user._id,
    companyId: user.companyId,
    tokenHash: nextHash,
    familyId: session.familyId,
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
    expiresAt,
  });

  const accessToken = signAccessToken(String(user._id), String(user.companyId), String(role._id));

  return {
    accessToken,
    refreshToken: nextRaw,
    expiresAt,
  };
}

export async function logoutSession(refreshToken?: string, actor?: AuditActor) {
  if (!refreshToken) return;
  const session = await RefreshSessionModel.findOneAndUpdate(
    { tokenHash: sha256(refreshToken), revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
    { new: true }
  );
  if (session && actor) {
    await recordAuditEvent({
      companyId: String(session.companyId),
      actor,
      action: 'LOGOUT',
      module: 'Auth',
      recordLabel: String(session.userId),
      outcome: 'success',
    }).catch(() => undefined);
  }
}

export async function logoutAllSessions(userId: string, companyId: string, actor: AuditActor) {
  await RefreshSessionModel.updateMany(
    { userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );
  await recordAuditEvent({
    companyId,
    actor,
    action: 'LOGOUT_ALL_SESSIONS',
    module: 'Auth',
    recordLabel: userId,
    outcome: 'success',
  });
}

export async function requestPasswordChangeOtp(params: {
  userId: string;
  currentPassword: string;
  newPassword: string;
  actor: AuditActor;
}) {
  const user = await UserModel.findById(params.userId).select('+passwordHash');
  if (!user || !user.passwordHash) throw new NotFoundError('User');

  if (!(await verifyPassword(params.currentPassword, user.passwordHash))) {
    throw new BadRequestError('Current password is incorrect');
  }

  const otp = generateOtp();
  user.passwordChangeOtpHash = hashOtp(otp);
  user.passwordChangeOtpExpiresAt = new Date(Date.now() + PASSWORD_OTP_TTL_MS);
  user.pendingPasswordHash = await hashPassword(params.newPassword);
  user.passwordResetOtpHash = undefined;
  user.passwordResetOtpExpiresAt = undefined;
  await user.save();

  let emailSent: boolean;
  try {
    emailSent = await sendPasswordOtpEmail(user.email, otp, 'change');
  } catch (error) {
    user.passwordChangeOtpHash = undefined;
    user.passwordChangeOtpExpiresAt = undefined;
    user.pendingPasswordHash = undefined;
    user.passwordResetOtpHash = undefined;
    user.passwordResetOtpExpiresAt = undefined;
    await user.save();
    throw error;
  }

  await recordAuditEvent({
    companyId: String(user.companyId),
    actor: params.actor,
    action: 'PASSWORD_CHANGE_OTP_REQUESTED',
    module: 'Auth',
    recordLabel: user.email,
    outcome: 'success',
  });

  return { otpSent: emailSent, ...developmentOtp(otp, emailSent) };
}

export async function verifyPasswordChangeOtp(params: {
  userId: string;
  otp: string;
  actor: AuditActor;
}) {
  const user = await UserModel.findById(params.userId).select(
    '+passwordChangeOtpHash +passwordChangeOtpExpiresAt +pendingPasswordHash'
  );
  if (
    !user ||
    !user.pendingPasswordHash ||
    !isOtpValid(params.otp, user.passwordChangeOtpHash, user.passwordChangeOtpExpiresAt)
  ) {
    throw new BadRequestError('Invalid or expired verification code');
  }

  user.passwordHash = user.pendingPasswordHash;
  user.passwordChangedAt = new Date();
  user.passwordChangeOtpHash = undefined;
  user.passwordChangeOtpExpiresAt = undefined;
  user.pendingPasswordHash = undefined;
  user.passwordResetOtpHash = undefined;
  user.passwordResetOtpExpiresAt = undefined;
  await user.save();

  await RefreshSessionModel.updateMany(
    { userId: user._id, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );

  await recordAuditEvent({
    companyId: String(user.companyId),
    actor: params.actor,
    action: 'CHANGE_PASSWORD',
    module: 'Auth',
    recordLabel: user.email,
    outcome: 'success',
  });
}

export async function requestPasswordReset(email: string) {
  const user = await UserModel.findOne({ email: email.trim().toLowerCase() }).select(
    '+passwordResetOtpHash +passwordResetOtpExpiresAt'
  );
  if (!user) {
    // Security-conscious response: do not reveal account existence
    return { requested: true };
  }

  const otp = generateOtp();
  user.passwordResetOtpHash = hashOtp(otp);
  user.passwordResetOtpExpiresAt = new Date(Date.now() + PASSWORD_OTP_TTL_MS);
  user.passwordChangeOtpHash = undefined;
  user.passwordChangeOtpExpiresAt = undefined;
  user.pendingPasswordHash = undefined;
  await user.save();

  let emailSent: boolean;
  try {
    emailSent = await sendPasswordOtpEmail(user.email, otp, 'reset');
  } catch (error) {
    user.passwordResetOtpHash = undefined;
    user.passwordResetOtpExpiresAt = undefined;
    user.passwordChangeOtpHash = undefined;
    user.passwordChangeOtpExpiresAt = undefined;
    user.pendingPasswordHash = undefined;
    await user.save();
    throw error;
  }

  await recordAuditEvent({
    companyId: String(user.companyId),
    actor: { actorType: 'system', label: 'password_reset_workflow' },
    action: 'PASSWORD_RESET_REQUESTED',
    module: 'Auth',
    recordLabel: user.email,
    outcome: 'success',
  });

  return {
    requested: true,
    ...developmentOtp(otp, emailSent),
  };
}

export async function completePasswordReset(email: string, otp: string, newPassword: string) {
  const user = await UserModel.findOne({
    email: email.trim().toLowerCase(),
  }).select('+passwordResetOtpHash +passwordResetOtpExpiresAt');

  if (!user || !isOtpValid(otp, user.passwordResetOtpHash, user.passwordResetOtpExpiresAt)) {
    throw new BadRequestError('Invalid or expired verification code');
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.passwordResetOtpHash = undefined;
  user.passwordResetOtpExpiresAt = undefined;
  user.passwordChangeOtpHash = undefined;
  user.passwordChangeOtpExpiresAt = undefined;
  user.pendingPasswordHash = undefined;
  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  await user.save();

  await RefreshSessionModel.updateMany(
    { userId: user._id, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );

  await recordAuditEvent({
    companyId: String(user.companyId),
    actor: { actorType: 'authenticated_user', userId: String(user._id), label: user.fullName },
    action: 'PASSWORD_RESET_COMPLETED',
    module: 'Auth',
    recordLabel: user.email,
    outcome: 'success',
  });
}
