import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  AuditLogModel,
  BatchModel,
  BrandModel,
  CategoryModel,
  CompanyModel,
  ProductModel,
  SerialNumberModel,
  StockBalanceModel,
  StockMovementModel,
  StockReservationModel,
  StoreSettingsModel,
  SupplierModel,
  WarehouseLocationModel,
  WarehouseModel,
} from '../src/models/index.js';
import {
  postStockTransaction,
  reverseStockTransaction,
} from '../src/services/stockEngine.service.js';
import {
  releaseReservation,
  reserveStock,
} from '../src/services/stockReservation.service.js';
import {
  clearReplicaTestCollections,
  setupReplicaTestDatabase,
  teardownReplicaTestDatabase,
} from './replicaSetup.js';
import { bootstrapInitialAdmin } from '../src/services/auth.service.js';

const app = createApp();
const devActor = {
  actorType: 'unauthenticated_dev_context' as const,
  label: 'unauthenticated_dev_context',
};

describe('Phase C1: Core Stock Ledger & Transaction Engine (Replica Set ACID)', () => {
  beforeAll(async () => {
    await setupReplicaTestDatabase();
  }, 30000);

  beforeEach(async () => {
    await clearReplicaTestCollections();
  });

  afterAll(async () => {
    await teardownReplicaTestDatabase();
  }, 20000);

  async function seedEngineFixtures() {
    const boot = await bootstrapInitialAdmin({
      companyCode: 'C1-CO',
      companyName: 'Engine Test Co',
      companyNameAr: 'شركة محرك المخزون',
      fullName: 'Engine Admin',
      fullNameAr: 'مدير المحرك',
      email: 'engine@c1.test',
      password: 'Engine#Password1',
    });
    const company = boot.company;
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'engine@c1.test',
      password: 'Engine#Password1',
    });
    const accessToken = loginRes.body.data.accessToken as string;
    const category = await CategoryModel.create({
      companyId: company._id,
      code: 'CAT-1',
      name: 'Controls',
      nameAr: 'تحكم',
    });
    const brand = await BrandModel.create({
      companyId: company._id,
      code: 'BRD-1',
      name: 'Siemens',
      nameAr: 'سيمنز',
      country: 'Germany',
    });
    const supplier = await SupplierModel.create({
      companyId: company._id,
      code: 'SUP-1',
      name: 'Main Supplier',
      nameAr: 'مورد رئيسي',
      contactPerson: 'Tariq',
      phone: '+966110000000',
      email: 'sup@c1.test',
      address: 'Riyadh',
    });
    const warehouse = await WarehouseModel.create({
      companyId: company._id,
      code: 'WH-C1',
      name: 'Main WH',
      nameAr: 'المستودع الرئيسي',
      branchName: 'Central',
      address: 'Riyadh',
      managerName: 'Faisal',
      phone: '+966110000001',
      email: 'wh@c1.test',
      status: 'active',
      capacityUnits: 10000,
    });
    const zone = await WarehouseLocationModel.create({
      companyId: company._id,
      warehouseId: warehouse._id,
      level: 'zone',
      code: 'Z-A',
      fullPath: 'Z-A',
      name: 'Zone A',
      locationType: 'picking',
      capacityUnits: 2000,
      status: 'active',
    });
    const blockedBin = await WarehouseLocationModel.create({
      companyId: company._id,
      warehouseId: warehouse._id,
      parentId: zone._id,
      level: 'rack',
      code: 'R-BLK',
      fullPath: 'Z-A / R-BLK',
      name: 'Blocked Rack',
      locationType: 'quarantine',
      capacityUnits: 200,
      status: 'blocked',
    });

    const regularProduct = await ProductModel.create({
      companyId: company._id,
      name: 'Stretch Film',
      nameAr: 'تغليف',
      sku: 'PKG-001',
      barcode: '100000000001',
      categoryId: category._id,
      brandId: brand._id,
      baseUnit: 'Roll',
      baseUnitAr: 'رول',
      purchasePrice: 20,
      sellingPrice: 30,
      preferredSupplierId: supplier._id,
      status: 'active',
      trackingType: 'none',
    });

    const batchProduct = await ProductModel.create({
      companyId: company._id,
      name: 'Gear Oil 20L',
      nameAr: 'زيت تروس',
      sku: 'CHM-001',
      barcode: '100000000002',
      categoryId: category._id,
      brandId: brand._id,
      baseUnit: 'Pail',
      baseUnitAr: 'عبوة',
      purchasePrice: 140,
      sellingPrice: 200,
      preferredSupplierId: supplier._id,
      status: 'active',
      trackingType: 'expiry',
    });

    const serialProduct = await ProductModel.create({
      companyId: company._id,
      name: 'S7-1500 PLC',
      nameAr: 'وحدة تحكم',
      sku: 'ELC-001',
      barcode: '100000000003',
      categoryId: category._id,
      brandId: brand._id,
      baseUnit: 'Unit',
      baseUnitAr: 'وحدة',
      purchasePrice: 1000,
      sellingPrice: 1400,
      preferredSupplierId: supplier._id,
      status: 'active',
      trackingType: 'serial',
    });

    await StoreSettingsModel.findOneAndUpdate(
      { companyId: company._id },
      {
        $set: {
          companyId: company._id,
          companyName: 'Engine Test Co',
          companyNameAr: 'شركة محرك المخزون',
          currency: 'USD',
          allowNegativeStock: false,
          autoReserveOnApproval: true,
          allocationStrategy: 'FEFO',
          expiryAlertDays: 30,
          lowStockAlertEnabled: true,
        },
      },
      { upsert: true }
    );

    return {
      company,
      accessToken,
      category,
      brand,
      supplier,
      warehouse,
      zone,
      blockedBin,
      regularProduct,
      batchProduct,
      serialProduct,
    };
  }

  describe('Basic Posting & Ledger Integrity', () => {
    it('posts inbound and outbound stock atomically via HTTP API and updates StockBalance + StockMovement + AuditLog', async () => {
      const { company, accessToken, warehouse, zone, regularProduct } = await seedEngineFixtures();

      // Inbound receipt
      const inRes = await request(app)
        .post('/api/v1/inventory/post')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
        companyId: String(company._id),
        productId: String(regularProduct._id),
        warehouseId: String(warehouse._id),
        locationId: String(zone._id),
        type: 'goods_receipt',
        quantity: 50,
        unitCost: 22,
        referenceNumber: 'GRN-5001',
        idempotencyKey: 'idem-in-5001',
        notes: 'Initial receipt',
      });

      expect(inRes.status).toBe(201);
      expect(inRes.body.data.idempotentReplay).toBe(false);
      expect(inRes.body.data.movement.direction).toBe('inbound');
      expect(inRes.body.data.movement.balanceBefore).toBe(0);
      expect(inRes.body.data.movement.balanceAfter).toBe(50);
      expect(inRes.body.data.balance.onHandQty).toBe(50);
      expect(inRes.body.data.balance.availableQty).toBe(50);

      // Outbound issue
      const outRes = await request(app)
        .post('/api/v1/inventory/post')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
        companyId: String(company._id),
        productId: String(regularProduct._id),
        warehouseId: String(warehouse._id),
        locationId: String(zone._id),
        type: 'stock_issue',
        quantity: 18,
        referenceNumber: 'ISS-5001',
        idempotencyKey: 'idem-out-5001',
      });

      expect(outRes.status).toBe(201);
      expect(outRes.body.data.movement.direction).toBe('outbound');
      expect(outRes.body.data.movement.quantityDelta).toBe(-18);
      expect(outRes.body.data.movement.balanceBefore).toBe(50);
      expect(outRes.body.data.movement.balanceAfter).toBe(32);
      expect(outRes.body.data.balance.onHandQty).toBe(32);
      expect(outRes.body.data.balance.availableQty).toBe(32);

      // Audit logs recorded with real authenticated user context
      const audits = await AuditLogModel.find({
        companyId: company._id,
        module: 'StockEngine',
      }).lean();
      expect(audits).toHaveLength(2);
      expect(audits[0].actorType).toBe('authenticated_user');
    });
  });

  describe('Validation & Tracking Guards', () => {
    it('rejects invalid product, warehouse, location, quantity, blocked location, inactive product, and inactive warehouse', async () => {
      const { company, category, brand, supplier, warehouse, zone, blockedBin, regularProduct } =
        await seedEngineFixtures();
      const fakeId = new mongoose.Types.ObjectId().toString();

      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: fakeId,
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            type: 'goods_receipt',
            quantity: 5,
            referenceNumber: 'GRN-BAD-1',
            idempotencyKey: 'bad-prod-1',
          },
          devActor
        )
      ).rejects.toThrow(/Product not found/i);

      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: fakeId,
            locationId: String(zone._id),
            type: 'goods_receipt',
            quantity: 5,
            referenceNumber: 'GRN-BAD-2',
            idempotencyKey: 'bad-wh-1',
          },
          devActor
        )
      ).rejects.toThrow(/Warehouse not found/i);

      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: String(warehouse._id),
            locationId: fakeId,
            type: 'goods_receipt',
            quantity: 5,
            referenceNumber: 'GRN-BAD-3',
            idempotencyKey: 'bad-loc-1',
          },
          devActor
        )
      ).rejects.toThrow(/Warehouse location not found/i);

      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            type: 'goods_receipt',
            quantity: 0,
            referenceNumber: 'GRN-BAD-4',
            idempotencyKey: 'bad-qty-1',
          },
          devActor
        )
      ).rejects.toThrow(/positive number/i);

      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(blockedBin._id),
            type: 'goods_receipt',
            quantity: 5,
            referenceNumber: 'GRN-BAD-5',
            idempotencyKey: 'bad-blk-1',
          },
          devActor
        )
      ).rejects.toThrow(/blocked/i);

      const inactiveProd = await ProductModel.create({
        companyId: company._id,
        name: 'Archived Item',
        nameAr: 'مؤرشف',
        sku: 'ARC-01',
        barcode: '999000111222',
        categoryId: category._id,
        brandId: brand._id,
        baseUnit: 'Unit',
        baseUnitAr: 'وحدة',
        purchasePrice: 10,
        sellingPrice: 15,
        preferredSupplierId: supplier._id,
        status: 'archived',
      });
      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(inactiveProd._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            type: 'goods_receipt',
            quantity: 5,
            referenceNumber: 'GRN-BAD-6',
            idempotencyKey: 'bad-inact-prod',
          },
          devActor
        )
      ).rejects.toThrow(/archived/i);

      const inactiveWh = await WarehouseModel.create({
        companyId: company._id,
        code: 'WH-OFF',
        name: 'Offline WH',
        nameAr: 'متوقف',
        branchName: 'West',
        address: 'Jeddah',
        managerName: 'Ali',
        phone: '+966120000000',
        email: 'off@c1.test',
        status: 'inactive',
        capacityUnits: 1000,
      });
      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: String(inactiveWh._id),
            locationId: String(zone._id),
            type: 'goods_receipt',
            quantity: 5,
            referenceNumber: 'GRN-BAD-7',
            idempotencyKey: 'bad-inact-wh',
          },
          devActor
        )
      ).rejects.toThrow(/inactive/i);
    });

    it('enforces batch/expiry and serial number tracking validation + FEFO allocation', async () => {
      const { company, warehouse, zone, batchProduct, serialProduct } = await seedEngineFixtures();

      // Missing batch/expiry rejected
      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(batchProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            type: 'goods_receipt',
            quantity: 10,
            referenceNumber: 'GRN-BAT-ERR',
            idempotencyKey: 'bat-err-1',
          },
          devActor
        )
      ).rejects.toThrow(/batchNumber/i);

      // Receive 2 batches with different expiry dates
      const soonExpiry = new Date(Date.now() + 10 * 86400_000).toISOString();
      const laterExpiry = new Date(Date.now() + 180 * 86400_000).toISOString();

      await postStockTransaction(
        {
          companyId: String(company._id),
          productId: String(batchProduct._id),
          warehouseId: String(warehouse._id),
          locationId: String(zone._id),
          type: 'goods_receipt',
          quantity: 10,
          batchNumber: 'BAT-LATER',
          expiryDate: laterExpiry,
          referenceNumber: 'GRN-BAT-1',
          idempotencyKey: 'bat-in-1',
        },
        devActor
      );
      await postStockTransaction(
        {
          companyId: String(company._id),
          productId: String(batchProduct._id),
          warehouseId: String(warehouse._id),
          locationId: String(zone._id),
          type: 'goods_receipt',
          quantity: 10,
          batchNumber: 'BAT-SOON',
          expiryDate: soonExpiry,
          referenceNumber: 'GRN-BAT-2',
          idempotencyKey: 'bat-in-2',
        },
        devActor
      );

      // Outbound without explicit batch selects BAT-SOON via FEFO policy
      const fefoIssue = await postStockTransaction(
        {
          companyId: String(company._id),
          productId: String(batchProduct._id),
          warehouseId: String(warehouse._id),
          locationId: String(zone._id),
          type: 'stock_issue',
          quantity: 4,
          referenceNumber: 'ISS-FEFO-1',
          idempotencyKey: 'bat-out-fefo',
        },
        devActor
      );
      expect(fefoIssue.movement.batchNumber).toBe('BAT-SOON');
      const soonBatch = await BatchModel.findOne({ batchNumber: 'BAT-SOON' }).lean();
      expect(soonBatch?.quantity).toBe(6);

      // Serial number mismatch rejected
      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(serialProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            type: 'goods_receipt',
            quantity: 2,
            serialNumbers: ['SN-ONLY-ONE'],
            referenceNumber: 'GRN-SN-ERR',
            idempotencyKey: 'sn-err-1',
          },
          devActor
        )
      ).rejects.toThrow(/requires exactly 2 serial/i);

      // Valid serial receipt + issue
      await postStockTransaction(
        {
          companyId: String(company._id),
          productId: String(serialProduct._id),
          warehouseId: String(warehouse._id),
          locationId: String(zone._id),
          type: 'goods_receipt',
          quantity: 2,
          serialNumbers: ['SN-1001', 'SN-1002'],
          referenceNumber: 'GRN-SN-1',
          idempotencyKey: 'sn-in-1',
        },
        devActor
      );
      await postStockTransaction(
        {
          companyId: String(company._id),
          productId: String(serialProduct._id),
          warehouseId: String(warehouse._id),
          locationId: String(zone._id),
          type: 'stock_issue',
          quantity: 1,
          serialNumbers: ['SN-1001'],
          referenceNumber: 'ISS-SN-1',
          idempotencyKey: 'sn-out-1',
        },
        devActor
      );

      const sn1 = await SerialNumberModel.findOne({ serialNumber: 'SN-1001' }).lean();
      const sn2 = await SerialNumberModel.findOne({ serialNumber: 'SN-1002' }).lean();
      expect(sn1?.status).toBe('dispatched');
      expect(sn2?.status).toBe('available');
    });
  });

  describe('Policies & Reservation Foundation', () => {
    it('rejects negative stock by default and permits it only when StoreSettings.allowNegativeStock is true', async () => {
      const { company, warehouse, zone, regularProduct } = await seedEngineFixtures();

      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            type: 'stock_issue',
            quantity: 5,
            referenceNumber: 'ISS-NEG-1',
            idempotencyKey: 'neg-reject-1',
          },
          devActor
        )
      ).rejects.toThrow(/Insufficient stock/i);

      // Enable allowNegativeStock policy
      await StoreSettingsModel.updateOne(
        { companyId: company._id },
        { $set: { allowNegativeStock: true } }
      );

      const allowed = await postStockTransaction(
        {
          companyId: String(company._id),
          productId: String(regularProduct._id),
          warehouseId: String(warehouse._id),
          locationId: String(zone._id),
          type: 'stock_issue',
          quantity: 5,
          referenceNumber: 'ISS-NEG-2',
          idempotencyKey: 'neg-allow-1',
        },
        devActor
      );
      expect(allowed.balance?.onHandQty).toBe(-5);
      expect(allowed.balance?.availableQty).toBe(0);
    });

    it('reserves and releases stock idempotently without modifying onHandQty and blocks over-reservation or issuing reserved stock', async () => {
      const { company, accessToken, warehouse, zone, regularProduct } = await seedEngineFixtures();

      await postStockTransaction(
        {
          companyId: String(company._id),
          productId: String(regularProduct._id),
          warehouseId: String(warehouse._id),
          locationId: String(zone._id),
          type: 'goods_receipt',
          quantity: 20,
          referenceNumber: 'GRN-RSV-1',
          idempotencyKey: 'rsv-seed-1',
        },
        devActor
      );

      // Over-reservation rejected
      const overRes = await request(app)
        .post('/api/v1/inventory/reservations')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
        companyId: String(company._id),
        productId: String(regularProduct._id),
        warehouseId: String(warehouse._id),
        locationId: String(zone._id),
        quantity: 25,
        referenceNumber: 'SO-900',
        idempotencyKey: 'rsv-over-1',
      });
      expect(overRes.status).toBe(409);

      // Valid reservation of 12 units
      const res1 = await request(app)
        .post('/api/v1/inventory/reservations')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
        companyId: String(company._id),
        productId: String(regularProduct._id),
        warehouseId: String(warehouse._id),
        locationId: String(zone._id),
        quantity: 12,
        referenceNumber: 'SO-901',
        idempotencyKey: 'rsv-valid-1',
      });
      expect(res1.status).toBe(201);
      expect(res1.body.data.balance.onHandQty).toBe(20);
      expect(res1.body.data.balance.reservedQty).toBe(12);
      expect(res1.body.data.balance.availableQty).toBe(8);

      // Idempotent reservation replay
      const resReplay = await request(app)
        .post('/api/v1/inventory/reservations')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
        companyId: String(company._id),
        productId: String(regularProduct._id),
        warehouseId: String(warehouse._id),
        locationId: String(zone._id),
        quantity: 12,
        referenceNumber: 'SO-901',
        idempotencyKey: 'rsv-valid-1',
      });
      expect(resReplay.status).toBe(200);
      expect(resReplay.body.data.idempotentReplay).toBe(true);

      // Cannot issue 10 unreserved units when only 8 are available
      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            type: 'stock_issue',
            quantity: 10,
            referenceNumber: 'ISS-RSV-BLK',
            idempotencyKey: 'iss-rsv-blk',
          },
          devActor
        )
      ).rejects.toThrow(/Insufficient unreserved available stock/i);

      // Partial release (5 units) + idempotent replay
      const reservationId = res1.body.data.reservation._id;
      const rel1 = await request(app)
        .post(`/api/v1/inventory/reservations/${reservationId}/release`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          companyId: String(company._id),
          quantity: 5,
          idempotencyKey: 'rel-part-1',
        });
      expect(rel1.status).toBe(200);
      expect(rel1.body.data.reservation.remainingQty).toBe(7);
      expect(rel1.body.data.reservation.status).toBe('partially_released');
      expect(rel1.body.data.balance.onHandQty).toBe(20);
      expect(rel1.body.data.balance.reservedQty).toBe(7);
      expect(rel1.body.data.balance.availableQty).toBe(13);

      const relReplay = await releaseReservation(
        {
          companyId: String(company._id),
          reservationId,
          quantity: 5,
          idempotencyKey: 'rel-part-1',
        },
        devActor
      );
      expect(relReplay.idempotentReplay).toBe(true);
      expect(relReplay.balance?.reservedQty).toBe(7);
    });
  });

  describe('Idempotency, Concurrency, Rollback & Reversals', () => {
    it('prevents duplicate posting under concurrent requests with identical idempotencyKey', async () => {
      const { company, warehouse, zone, regularProduct } = await seedEngineFixtures();

      const results = await Promise.all(
        Array.from({ length: 5 }).map(() =>
          postStockTransaction(
            {
              companyId: String(company._id),
              productId: String(regularProduct._id),
              warehouseId: String(warehouse._id),
              locationId: String(zone._id),
              type: 'goods_receipt',
              quantity: 30,
              referenceNumber: 'GRN-CONC-IDEM',
              idempotencyKey: 'shared-idem-key-1',
            },
            devActor
          )
        )
      );

      const freshPosts = results.filter((r) => !r.idempotentReplay);
      expect(freshPosts).toHaveLength(1);

      const movements = await StockMovementModel.find({ companyId: company._id }).lean();
      expect(movements).toHaveLength(1);

      const balance = await StockBalanceModel.findOne({
        productId: regularProduct._id,
        warehouseId: warehouse._id,
        locationId: zone._id,
      }).lean();
      expect(balance?.onHandQty).toBe(30);
    });

    it('serializes concurrent outbound issues and prevents negative stock corruption', async () => {
      const { company, warehouse, zone, regularProduct } = await seedEngineFixtures();

      await postStockTransaction(
        {
          companyId: String(company._id),
          productId: String(regularProduct._id),
          warehouseId: String(warehouse._id),
          locationId: String(zone._id),
          type: 'goods_receipt',
          quantity: 10,
          referenceNumber: 'GRN-RACE',
          idempotencyKey: 'race-seed',
        },
        devActor
      );

      const settled = await Promise.allSettled([
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            type: 'stock_issue',
            quantity: 8,
            referenceNumber: 'ISS-RACE-A',
            idempotencyKey: 'race-out-a',
          },
          devActor
        ),
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            type: 'stock_issue',
            quantity: 8,
            referenceNumber: 'ISS-RACE-B',
            idempotencyKey: 'race-out-b',
          },
          devActor
        ),
      ]);

      const fulfilled = settled.filter((s) => s.status === 'fulfilled');
      const rejected = settled.filter((s) => s.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      const balance = await StockBalanceModel.findOne({
        productId: regularProduct._id,
        warehouseId: warehouse._id,
        locationId: zone._id,
      }).lean();
      expect(balance?.onHandQty).toBe(2);
      expect(balance?.availableQty).toBe(2);
    });

    it('prevents over-reservation under concurrent reservation requests', async () => {
      const { company, warehouse, zone, regularProduct } = await seedEngineFixtures();

      await postStockTransaction(
        {
          companyId: String(company._id),
          productId: String(regularProduct._id),
          warehouseId: String(warehouse._id),
          locationId: String(zone._id),
          type: 'goods_receipt',
          quantity: 10,
          referenceNumber: 'GRN-RSV-RACE',
          idempotencyKey: 'rsv-race-seed',
        },
        devActor
      );

      const settled = await Promise.allSettled([
        reserveStock(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            quantity: 7,
            referenceNumber: 'SO-RACE-1',
            idempotencyKey: 'rsv-race-1',
          },
          devActor
        ),
        reserveStock(
          {
            companyId: String(company._id),
            productId: String(regularProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            quantity: 7,
            referenceNumber: 'SO-RACE-2',
            idempotencyKey: 'rsv-race-2',
          },
          devActor
        ),
      ]);

      expect(settled.filter((s) => s.status === 'fulfilled')).toHaveLength(1);
      expect(settled.filter((s) => s.status === 'rejected')).toHaveLength(1);

      const balance = await StockBalanceModel.findOne({
        productId: regularProduct._id,
        warehouseId: warehouse._id,
        locationId: zone._id,
      }).lean();
      expect(balance?.reservedQty).toBe(7);
      expect(balance?.availableQty).toBe(3);
      expect(await StockReservationModel.countDocuments({ companyId: company._id })).toBe(1);
    });

    it('rolls back StockBalance, StockMovement, Batch, and SerialNumber completely if a failure occurs mid-transaction', async () => {
      const { company, warehouse, zone, serialProduct } = await seedEngineFixtures();

      await expect(
        postStockTransaction(
          {
            companyId: String(company._id),
            productId: String(serialProduct._id),
            warehouseId: String(warehouse._id),
            locationId: String(zone._id),
            type: 'goods_receipt',
            quantity: 2,
            serialNumbers: ['SN-RB-1', 'SN-RB-2'],
            referenceNumber: 'GRN-ROLLBACK',
            idempotencyKey: 'rollback-key-1',
            __testHookFailAfterWrite: () => {
              throw new Error('Simulated mid-transaction crash after ledger & balance writes');
            },
          },
          devActor
        )
      ).rejects.toThrow(/Simulated mid-transaction crash/);

      expect(await StockMovementModel.countDocuments({ companyId: company._id })).toBe(0);
      expect(await StockBalanceModel.countDocuments({ companyId: company._id })).toBe(0);
      expect(await SerialNumberModel.countDocuments({ companyId: company._id })).toBe(0);
    });

    it('reverses posted transactions atomically and prevents duplicate reversals', async () => {
      const { company, accessToken, warehouse, zone, regularProduct } = await seedEngineFixtures();

      const receipt = await postStockTransaction(
        {
          companyId: String(company._id),
          productId: String(regularProduct._id),
          warehouseId: String(warehouse._id),
          locationId: String(zone._id),
          type: 'goods_receipt',
          quantity: 40,
          referenceNumber: 'GRN-REV-1',
          idempotencyKey: 'rev-seed-1',
        },
        devActor
      );

      const revRes = await request(app)
        .post('/api/v1/inventory/reversals')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
        companyId: String(company._id),
        movementId: String(receipt.movement._id),
        idempotencyKey: 'rev-key-1',
        reason: 'Posted to wrong warehouse',
      });

      expect(revRes.status).toBe(201);
      expect(revRes.body.data.reversalMovement.type).toBe('reversal');
      expect(revRes.body.data.reversalMovement.direction).toBe('outbound');
      expect(revRes.body.data.reversalMovement.quantityDelta).toBe(-40);
      expect(revRes.body.data.reversalMovement.referenceNumber).toBe('REV-GRN-REV-1');
      expect(revRes.body.data.balance.onHandQty).toBe(0);

      // Second reversal with a DIFFERENT idempotency key must be rejected (409)
      const dupRevRes = await request(app)
        .post('/api/v1/inventory/reversals')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
        companyId: String(company._id),
        movementId: String(receipt.movement._id),
        idempotencyKey: 'rev-key-2',
        reason: 'Attempt duplicate reversal',
      });
      expect(dupRevRes.status).toBe(409);

      // Reversing a reversal movement itself must be rejected
      await expect(
        reverseStockTransaction(
          {
            companyId: String(company._id),
            movementId: revRes.body.data.reversalMovement._id,
            idempotencyKey: 'rev-of-rev',
            reason: 'Invalid',
          },
          devActor
        )
      ).rejects.toThrow(/cannot itself be reversed/i);

      // Ledger retains full history (original + reversal)
      expect(await StockMovementModel.countDocuments({ companyId: company._id })).toBe(2);
    });
  });
});
