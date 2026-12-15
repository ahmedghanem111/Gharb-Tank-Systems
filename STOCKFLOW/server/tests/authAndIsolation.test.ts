import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  AuditLogModel,
  CompanyModel,
  RoleModel,
  UserModel,
  WarehouseModel,
} from '../src/models/index.js';
import { syncPermissionsAndDefaultRoles } from '../src/services/auth.service.js';
import { clearTestCollections, setupTestDatabase, teardownTestDatabase } from './setup.js';

const app = createApp();

describe('STOCKFLOW Security: Auth, Token Rotation, RBAC & Multi-Tenant Scope Isolation', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestCollections();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('supports bootstrap -> login -> refresh cookie rotation -> reuse detection -> logout-all -> password reset', async () => {
    // 1. Status starts uninitialized
    const st1 = await request(app).get('/api/v1/auth/status');
    expect(st1.status).toBe(200);
    expect(st1.body.data.initialized).toBe(false);

    // 2. Bootstrap creates first company + Super Admin
    const bootRes = await request(app).post('/api/v1/auth/bootstrap').send({
      companyCode: 'SF-MAIN',
      companyName: 'Stockflow Corp',
      companyNameAr: 'شركة ستوك فلو',
      fullName: 'Tariq Admin',
      fullNameAr: 'طارق المدير',
      email: 'tariq@sf.local',
      password: 'StrongPassword#1',
    });
    expect(bootRes.status).toBe(201);

    // Second bootstrap attempt -> 409
    const bootDup = await request(app).post('/api/v1/auth/bootstrap').send({
      companyCode: 'SF-DUP',
      companyName: 'Dup',
      companyNameAr: 'مكرر',
      fullName: 'Hacker',
      fullNameAr: 'مهاجم',
      email: 'hack@sf.local',
      password: 'StrongPassword#1',
    });
    expect(bootDup.status).toBe(409);

    // 3. Login with cookie jar / Set-Cookie
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'tariq@sf.local',
      password: 'StrongPassword#1',
    });
    expect(loginRes.status).toBe(200);
    const token1 = loginRes.body.data.accessToken as string;
    const cookies1 = loginRes.headers['set-cookie'] as unknown as string[];
    expect(cookies1?.[0]).toContain('stockflow_rt=');

    // /me succeeds
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token1}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe('tariq@sf.local');

    // 4. Refresh rotates cookie
    const refresh1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies1);
    expect(refresh1.status).toBe(200);
    const cookies2 = refresh1.headers['set-cookie'] as unknown as string[];
    expect(cookies2?.[0]).toContain('stockflow_rt=');
    expect(cookies2?.[0]).not.toBe(cookies1[0]);

    // 5. Reusing stolen/old refresh cookie1 MUST fail with 401 AND revoke family (so cookies2 also invalidated)
    const reuseAttempt = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies1);
    expect(reuseAttempt.status).toBe(401);
    const invalidatedFamily = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies2);
    expect(invalidatedFamily.status).toBe(401);

    // 6. Change password invalidates existing access tokens issued earlier
    const loginRes2 = await request(app).post('/api/v1/auth/login').send({
      email: 'tariq@sf.local',
      password: 'StrongPassword#1',
    });
    const oldToken = loginRes2.body.data.accessToken as string;
    // Wait 1.1s so iat < passwordChangedAt timestamp rounded to sec
    await new Promise((r) => setTimeout(r, 1100));
    const cpRequest = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({ currentPassword: 'StrongPassword#1', newPassword: 'NewStrongPassword#2' });
    expect(cpRequest.status).toBe(200);
    expect(cpRequest.body.data.devOtp).toMatch(/^\d{6}$/);

    const wrongPasswordOtp = await request(app)
      .post('/api/v1/auth/change-password/verify')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({ otp: cpRequest.body.data.devOtp === '000000' ? '000001' : '000000' });
    expect(wrongPasswordOtp.status).toBe(400);

    const unchangedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'tariq@sf.local',
      password: 'StrongPassword#1',
    });
    expect(unchangedLogin.status).toBe(200);

    const cpRes = await request(app)
      .post('/api/v1/auth/change-password/verify')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({ otp: cpRequest.body.data.devOtp });
    expect(cpRes.status).toBe(200);

    const staleMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);
    expect(staleMe.status).toBe(401);

    // 7. Brute-force account lockout after 5 bad attempts
    for (let i = 0; i < 5; i++) {
      const bad = await request(app).post('/api/v1/auth/login').send({
        email: 'tariq@sf.local',
        password: 'WrongPassword!',
      });
      expect(bad.status).toBe(401);
    }

    // Even valid password fails while locked with lock message -> 401
    const whileLocked = await request(app).post('/api/v1/auth/login').send({
      email: 'tariq@sf.local',
      password: 'NewStrongPassword#2',
    });
    expect(whileLocked.status).toBe(401);
    expect(String(whileLocked.body.error.message)).toMatch(/locked/i);
  });

  it('sends and verifies an emailed OTP for forgotten-password resets', async () => {
    await request(app).post('/api/v1/auth/bootstrap').send({
      companyCode: 'RESET-TEST',
      companyName: 'Reset Test',
      companyNameAr: 'اختبار',
      fullName: 'Reset Admin',
      fullNameAr: 'مدير',
      email: 'reset@sf.local',
      password: 'OriginalPassword#1',
    });

    const unknownAccount = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'missing@sf.local' });
    expect(unknownAccount.status).toBe(200);
    expect(unknownAccount.body.data).toEqual({ requested: true });

    const requested = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'reset@sf.local' });
    expect(requested.status).toBe(200);
    expect(requested.body.data.devOtp).toMatch(/^\d{6}$/);

    const invalidCode = await request(app).post('/api/v1/auth/reset-password').send({
      email: 'reset@sf.local',
      otp: requested.body.data.devOtp === '000000' ? '000001' : '000000',
      newPassword: 'ReplacementPassword#2',
    });
    expect(invalidCode.status).toBe(400);

    const reset = await request(app).post('/api/v1/auth/reset-password').send({
      email: 'reset@sf.local',
      otp: requested.body.data.devOtp,
      newPassword: 'ReplacementPassword#2',
    });
    expect(reset.status).toBe(200);
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'reset@sf.local',
      password: 'ReplacementPassword#2',
    });
    expect(login.status).toBe(200);
  });

  it('enforces RBAC 403 + ACCESS_DENIED audit logs, warehouse scope isolation, and cross-company isolation', async () => {
    // Bootstrap Super Admin in Company A
    const bootRes = await request(app).post('/api/v1/auth/bootstrap').send({
      companyCode: 'COMP-A',
      companyName: 'Company Alpha',
      companyNameAr: 'شركة ألفا',
      fullName: 'Alpha SuperAdmin',
      fullNameAr: 'مدير ألفا',
      email: 'super@alpha.test',
      password: 'AlphaPassword#1',
    });
    const companyAId = bootRes.body.data.company._id as string;

    const alphaLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'super@alpha.test',
      password: 'AlphaPassword#1',
    });
    const superToken = alphaLogin.body.data.accessToken as string;

    // Create 2 warehouses in Company A
    const wh1 = await WarehouseModel.create({
      companyId: companyAId,
      code: 'WH-A1',
      name: 'Alpha WH 1',
      nameAr: 'مستودع 1',
      branchName: 'North',
      address: 'Riyadh',
      managerName: 'M1',
      phone: '+966111111111',
      email: 'w1@alpha.test',
      capacityUnits: 1000,
    });
    const wh2 = await WarehouseModel.create({
      companyId: companyAId,
      code: 'WH-A2',
      name: 'Alpha WH 2',
      nameAr: 'مستودع 2',
      branchName: 'South',
      address: 'Jeddah',
      managerName: 'M2',
      phone: '+966122222222',
      email: 'w2@alpha.test',
      capacityUnits: 1000,
    });

    // Find 'Stock Operator' role in Company A
    const rolesRes = await request(app)
      .get('/api/v1/roles')
      .set('Authorization', `Bearer ${superToken}`);
    const operatorRole = (rolesRes.body.data as Array<{ _id: string; name: string }>).find(
      (r) => r.name === 'Stock Operator'
    )!;
    const companyAdminRole = (rolesRes.body.data as Array<{ _id: string; name: string }>).find(
      (r) => r.name === 'Company Admin'
    )!;

    // Create Warehouse Operator scoped ONLY to WH-A1
    await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'WH1 Operator',
        fullNameAr: 'موظف مستودع 1',
        email: 'op1@alpha.test',
        password: 'OpPassword#1',
        roleId: operatorRole._id,
        scopeType: 'warehouse',
        scopedWarehouseIds: [String(wh1._id)],
      });

    const opLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'op1@alpha.test',
      password: 'OpPassword#1',
    });
    const opToken = opLogin.body.data.accessToken as string;

    // Operator does NOT have 'users.manage' -> 403 & logged to AuditLog
    const deniedUsers = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${opToken}`);
    expect(deniedUsers.status).toBe(403);

    const deniedAudit = await AuditLogModel.findOne({
      companyId: companyAId,
      action: 'ACCESS_DENIED',
      outcome: 'denied',
    }).lean();
    expect(deniedAudit).toBeTruthy();

    // Operator listing warehouses ONLY receives WH-A1
    const opWhList = await request(app)
      .get('/api/v1/warehouses')
      .set('Authorization', `Bearer ${opToken}`);
    expect(opWhList.status).toBe(200);
    expect(opWhList.body.data).toHaveLength(1);
    expect(opWhList.body.data[0].code).toBe('WH-A1');

    // Operator querying WH-A2 explicitly -> 403 Forbidden
    const opWh2 = await request(app)
      .get(`/api/v1/warehouses/${String(wh2._id)}`)
      .set('Authorization', `Bearer ${opToken}`);
    expect(opWh2.status).toBe(403);

    // Multi-tenant isolation: Create Company B and a Company Admin in Company B
    const companyB = await CompanyModel.create({
      code: 'COMP-B',
      name: 'Beta Logistics',
      nameAr: 'بيتا',
      defaultCurrency: 'USD',
      status: 'active',
    });
    await syncPermissionsAndDefaultRoles(String(companyB._id));
    const roleB = await RoleModel.findOne({
      companyId: companyB._id,
      name: 'Company Admin',
    }).lean();
    await UserModel.create({
      companyId: companyB._id,
      fullName: 'Beta Admin',
      fullNameAr: 'مدير بيتا',
      email: 'admin@beta.test',
      passwordHash: (await UserModel.findOne({ email: 'super@alpha.test' }).lean())!.passwordHash,
      roleId: roleB!._id,
      scopeType: 'company',
      status: 'active',
    });

    // Also create Company A's non-super Company Admin
    await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Alpha Admin',
        fullNameAr: 'مدير شركة ألفا',
        email: 'cadmin@alpha.test',
        password: 'CAdminPassword#1',
        roleId: companyAdminRole._id,
        scopeType: 'company',
      });
    const cAdminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'cadmin@alpha.test',
      password: 'CAdminPassword#1',
    });
    const cAdminToken = cAdminLogin.body.data.accessToken as string;

    // Alpha Company Admin trying to access Company B data -> 403 Forbidden
    const crossCompanyQuery = await request(app)
      .get('/api/v1/warehouses')
      .set('Authorization', `Bearer ${cAdminToken}`)
      .query({ companyId: String(companyB._id) });
    expect(crossCompanyQuery.status).toBe(403);
  });
});
