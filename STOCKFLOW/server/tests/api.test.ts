import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  BrandModel,
  CategoryModel,
  StockBalanceModel,
  StockMovementModel,
  SupplierModel,
  WarehouseLocationModel,
  WarehouseModel,
} from '../src/models/index.js';
import { bootstrapInitialAdmin } from '../src/services/auth.service.js';
import { clearTestCollections, setupTestDatabase, teardownTestDatabase } from './setup.js';

const app = createApp();

describe('STOCKFLOW REST API v1', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestCollections();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  async function seedApiContext() {
    const boot = await bootstrapInitialAdmin({
      companyCode: 'COMP-API',
      companyName: 'API Test Logistics',
      companyNameAr: 'شركة اختبار API',
      fullName: 'API Admin',
      fullNameAr: 'مدير API',
      email: 'admin@api.test',
      password: 'Password#2026!',
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@api.test',
      password: 'Password#2026!',
    });
    const accessToken = loginRes.body.data.accessToken as string;
    const company = boot.company;

    const category = await CategoryModel.create({
      companyId: company._id,
      code: 'CAT-API',
      name: 'Automation',
      nameAr: 'أتمتة',
    });
    const brand = await BrandModel.create({
      companyId: company._id,
      code: 'BRD-API',
      name: 'Siemens',
      nameAr: 'سيمنز',
      country: 'Germany',
    });
    const supplier = await SupplierModel.create({
      companyId: company._id,
      code: 'SUP-API',
      name: 'Tech Supplier',
      nameAr: 'مورد تقني',
      contactPerson: 'Nadia',
      phone: '+966110000000',
      email: 'sup@api.test',
      address: 'Riyadh',
    });

    return { company, category, brand, supplier, accessToken };
  }

  it('GET /api/v1/health returns database status and protected endpoints reject anonymous requests with 401', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.database.connected).toBe(true);

    const anonProducts = await request(app).get('/api/v1/products');
    expect(anonProducts.status).toBe(401);
  });

  it('validates product payloads, handles duplicate SKU 409, and supports pagination/filtering/archiving', async () => {
    const { company, category, brand, supplier, accessToken } = await seedApiContext();

    // Invalid payload -> 400
    const badRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'X' });
    expect(badRes.status).toBe(400);
    expect(badRes.body.success).toBe(false);
    expect(badRes.body.error.code).toBe('VALIDATION_ERROR');

    const payload = {
      companyId: String(company._id),
      name: 'Siemens S7-1500 PLC',
      nameAr: 'وحدة تحكم سيمنز',
      sku: 'ELC-SIE-1500',
      barcode: '4047623401500',
      categoryId: String(category._id),
      brandId: String(brand._id),
      baseUnit: 'Unit',
      baseUnitAr: 'وحدة',
      purchasePrice: 1200,
      sellingPrice: 1650,
      minStockLevel: 5,
      maxStockLevel: 50,
      reorderPoint: 10,
      preferredSupplierId: String(supplier._id),
    };

    const createRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(payload);
    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.sku).toBe('ELC-SIE-1500');

    // Duplicate SKU -> 409 Conflict
    const dupRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(payload);
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.success).toBe(false);
    expect(dupRes.body.error.code).toBe('CONFLICT');

    // List with pagination & search
    const listRes = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${accessToken}`)
      .query({ companyId: String(company._id), search: '1500', page: 1, pageSize: 10 });
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.meta).toMatchObject({ total: 1, page: 1, pageSize: 10 });

    // Archive endpoint
    const productId = createRes.body.data._id;
    const archRes = await request(app)
      .post(`/api/v1/products/${productId}/archive`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(archRes.status).toBe(200);
    expect(archRes.body.data.status).toBe('archived');
  });

  it('enforces hierarchical warehouse location creation (Zone -> Rack -> Shelf -> Bin)', async () => {
    const { company, accessToken } = await seedApiContext();

    const whRes = await request(app)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        companyId: String(company._id),
        code: 'WH-RYD',
        name: 'Riyadh Hub',
        nameAr: 'مركز الرياض',
        branchName: 'Central',
        address: 'Al-Sulay, Riyadh',
        managerName: 'Faisal',
        phone: '+966118104500',
        email: 'ryd@stockflow.test',
        capacityUnits: 10000,
      });
    expect(whRes.status).toBe(201);
    const warehouseId = whRes.body.data._id;

    // Bin without parent -> 400
    const badBin = await request(app)
      .post('/api/v1/locations')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        companyId: String(company._id),
        warehouseId,
        level: 'bin',
        code: 'B-01',
        name: 'Invalid Bin',
        locationType: 'picking',
        capacityUnits: 100,
      });
    expect(badBin.status).toBe(400);

    const zoneRes = await request(app)
      .post('/api/v1/locations')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        companyId: String(company._id),
        warehouseId,
        level: 'zone',
        code: 'Z-A',
        name: 'Zone A',
        locationType: 'picking',
        capacityUnits: 2000,
      });
    expect(zoneRes.status).toBe(201);
    expect(zoneRes.body.data.fullPath).toBe('Z-A');

    const rackRes = await request(app)
      .post('/api/v1/locations')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        companyId: String(company._id),
        warehouseId,
        parentId: zoneRes.body.data._id,
        level: 'rack',
        code: 'R-01',
        name: 'Rack 01',
        locationType: 'picking',
        capacityUnits: 500,
      });
    expect(rackRes.status).toBe(201);
    expect(rackRes.body.data.fullPath).toBe('Z-A / R-01');
  });

  it('returns calculated availableQty and stockStatus on /inventory/balances and ledger rows on /stock-movements', async () => {
    const { company, category, brand, supplier, accessToken } = await seedApiContext();

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        companyId: String(company._id),
        name: 'Pressure Sensor',
        nameAr: 'حساس ضغط',
        sku: 'SEN-01',
        barcode: '111222333444',
        categoryId: String(category._id),
        brandId: String(brand._id),
        baseUnit: 'Piece',
        baseUnitAr: 'قطعة',
        purchasePrice: 80,
        sellingPrice: 120,
        minStockLevel: 10,
        maxStockLevel: 100,
        reorderPoint: 15,
        preferredSupplierId: String(supplier._id),
      });

    const warehouse = await WarehouseModel.create({
      companyId: company._id,
      code: 'WH-INV',
      name: 'Inv WH',
      nameAr: 'مستودع',
      branchName: 'Main',
      address: 'Jeddah',
      managerName: 'Yasser',
      phone: '+966120000000',
      email: 'inv@test.io',
      capacityUnits: 3000,
    });
    const zone = await WarehouseLocationModel.create({
      companyId: company._id,
      warehouseId: warehouse._id,
      level: 'zone',
      code: 'Z-1',
      fullPath: 'Z-1',
      name: 'Zone 1',
      locationType: 'picking',
      capacityUnits: 1000,
    });

    await StockBalanceModel.create({
      companyId: company._id,
      productId: prodRes.body.data._id,
      warehouseId: warehouse._id,
      locationId: zone._id,
      onHandQty: 18,
      reservedQty: 5,
      incomingQty: 20,
      unitCost: 80,
    });

    await StockMovementModel.create({
      companyId: company._id,
      referenceNumber: 'GRN-100',
      type: 'goods_receipt',
      productId: prodRes.body.data._id,
      warehouseId: warehouse._id,
      locationId: zone._id,
      quantityDelta: 18,
      balanceAfter: 18,
      unitCost: 80,
      performedBy: 'Operator',
    });

    const balRes = await request(app)
      .get('/api/v1/inventory/balances')
      .set('Authorization', `Bearer ${accessToken}`)
      .query({ companyId: String(company._id) });
    expect(balRes.status).toBe(200);
    expect(balRes.body.data).toHaveLength(1);
    expect(balRes.body.data[0].availableQty).toBe(13);
    expect(balRes.body.data[0].stockStatus).toBe('low_stock');

    const movRes = await request(app)
      .get('/api/v1/stock-movements')
      .set('Authorization', `Bearer ${accessToken}`)
      .query({ companyId: String(company._id) });
    expect(movRes.status).toBe(200);
    expect(movRes.body.data).toHaveLength(1);
    expect(movRes.body.data[0].referenceNumber).toBe('GRN-100');
  });

  it('handles settings upsert and 404/400 error responses cleanly', async () => {
    const { company, accessToken } = await seedApiContext();

    const putRes = await request(app)
      .put('/api/v1/settings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        companyId: String(company._id),
        companyName: 'Al-Gharb Logistics',
        companyNameAr: 'الغرب اللوجستية',
        currency: 'SAR',
        allowNegativeStock: false,
        allocationStrategy: 'FEFO',
        expiryAlertDays: 45,
      });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.currency).toBe('SAR');

    const getRes = await request(app)
      .get('/api/v1/settings')
      .set('Authorization', `Bearer ${accessToken}`)
      .query({ companyId: String(company._id) });
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.expiryAlertDays).toBe(45);

    const invalidIdRes = await request(app)
      .get('/api/v1/products/not-an-object-id')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(invalidIdRes.status).toBe(400);
    expect(invalidIdRes.body.error.code).toBe('VALIDATION_ERROR');

    const notFoundRes = await request(app)
      .get('/api/v1/products/65f0c1d2e3a4b5c6d7e8f901')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.error.code).toBe('NOT_FOUND');

    const unknownRoute = await request(app).get('/api/v1/nonexistent');
    expect(unknownRoute.status).toBe(404);
  });

  it('fails safely with 503 TRANSACTIONS_UNAVAILABLE when posting stock on a standalone MongoDB without replica set', async () => {
    const { company, category, brand, supplier, accessToken } = await seedApiContext();
    const fakeId = '65f0c1d2e3a4b5c6d7e8f901';
    const res = await request(app)
      .post('/api/v1/inventory/post')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        companyId: String(company._id),
        productId: fakeId,
        warehouseId: String(category._id),
        locationId: String(brand._id),
        type: 'goods_receipt',
        quantity: 5,
        referenceNumber: `GRN-STANDALONE-${String(supplier._id).slice(-4)}`,
        idempotencyKey: 'standalone-tx-check',
      });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('TRANSACTIONS_UNAVAILABLE');
  });
});
