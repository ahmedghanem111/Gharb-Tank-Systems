import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  AuditLogModel,
  BatchModel,
  BrandModel,
  CategoryModel,
  CompanyModel,
  RoleModel,
  SerialNumberModel,
  StockBalanceModel,
  StockMovementModel,
  StockReservationModel,
  StoreSettingsModel,
  SupplierModel,
  UserModel,
  WarehouseLocationModel,
  WarehouseModel,
} from '../src/models/index.js';
import { syncPermissionsAndDefaultRoles } from '../src/services/auth.service.js';
import {
  clearReplicaTestCollections,
  setupReplicaTestDatabase,
  teardownReplicaTestDatabase,
} from './replicaSetup.js';

const app = createApp();

describe('Phase 3 — Transactional Operational Engines (Comprehensive Replica Set Suite)', () => {
  let replicaAvailable = false;

  beforeAll(async () => {
    const uri = await setupReplicaTestDatabase();
    replicaAvailable = Boolean(uri);
  }, 60000);

  beforeEach(async () => {
    await clearReplicaTestCollections();
  });

  afterAll(async () => {
    await teardownReplicaTestDatabase();
  });

  async function seedEnv() {
    const boot = await request(app).post('/api/v1/auth/bootstrap').send({
      companyCode: 'SF-P3',
      companyName: 'Phase3 Enterprises',
      companyNameAr: 'شركة المرحلة الثالثة',
      fullName: 'Phase3 SuperAdmin',
      fullNameAr: 'مدير العمليات',
      email: 'p3@stockflow.test',
      password: 'Phase3#Password1',
    });
    expect(boot.status).toBe(201);
    const companyId = boot.body.data.company._id as string;

    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'p3@stockflow.test',
      password: 'Phase3#Password1',
    });
    const token = login.body.data.accessToken as string;
    const auth = { Authorization: `Bearer ${token}` };

    const category = await CategoryModel.create({
      companyId,
      code: 'CAT-P3',
      name: 'Industrial',
      nameAr: 'صناعي',
    });
    const brand = await BrandModel.create({
      companyId,
      code: 'BRD-P3',
      name: 'Siemens',
      nameAr: 'سيمنز',
      country: 'Germany',
    });
    const supplier = await SupplierModel.create({
      companyId,
      code: 'SUP-P3',
      name: 'Apex Industrial Supply',
      nameAr: 'توريد أبيكس',
      contactPerson: 'Karim',
      phone: '+966500000100',
      email: 'sup@p3.test',
      address: 'Riyadh Industrial City',
    });

    const wh1 = await WarehouseModel.create({
      companyId,
      code: 'WH-01',
      name: 'Central Hub',
      nameAr: 'المركز الرئيسي',
      branchName: 'Riyadh',
      address: 'District 1',
      managerName: 'Nabil',
      phone: '+966111111101',
      email: 'wh1@p3.test',
      capacityUnits: 20000,
    });
    const wh2 = await WarehouseModel.create({
      companyId,
      code: 'WH-02',
      name: 'Dammam Depot',
      nameAr: 'مستودع الدمام',
      branchName: 'Dammam',
      address: 'Port Gate',
      managerName: 'Faisal',
      phone: '+966133333302',
      email: 'wh2@p3.test',
      capacityUnits: 15000,
    });

    const loc1 = await WarehouseLocationModel.create({
      companyId,
      warehouseId: wh1._id,
      level: 'zone',
      code: 'Z1-PICK',
      fullPath: 'Z1-PICK',
      name: 'Picking Zone 1',
      locationType: 'picking',
      capacityUnits: 10000,
    });
    const loc1Alt = await WarehouseLocationModel.create({
      companyId,
      warehouseId: wh1._id,
      level: 'zone',
      code: 'Z1-STOR',
      fullPath: 'Z1-STOR',
      name: 'Storage Zone 1',
      locationType: 'bulk_storage',
      capacityUnits: 10000,
    });
    const loc1Blocked = await WarehouseLocationModel.create({
      companyId,
      warehouseId: wh1._id,
      level: 'zone',
      code: 'Z1-BLK',
      fullPath: 'Z1-BLK',
      name: 'Blocked Zone 1',
      locationType: 'quarantine',
      status: 'blocked',
      capacityUnits: 1000,
    });
    const loc2 = await WarehouseLocationModel.create({
      companyId,
      warehouseId: wh2._id,
      level: 'zone',
      code: 'Z2-RCV',
      fullPath: 'Z2-RCV',
      name: 'Receiving Zone 2',
      locationType: 'receiving',
      capacityUnits: 10000,
    });

    const standardProdRes = await request(app)
      .post('/api/v1/products')
      .set(auth)
      .send({
        companyId,
        name: 'Servo Valve',
        nameAr: 'صمام سيرفو',
        sku: 'SRV-100',
        barcode: '6281000001001',
        categoryId: String(category._id),
        brandId: String(brand._id),
        baseUnit: 'Unit',
        baseUnitAr: 'وحدة',
        purchasePrice: 100,
        sellingPrice: 160,
        minStockLevel: 5,
        maxStockLevel: 500,
        reorderPoint: 10,
        preferredSupplierId: String(supplier._id),
        trackingType: 'none',
      });
    const batchProdRes = await request(app)
      .post('/api/v1/products')
      .set(auth)
      .send({
        companyId,
        name: 'Industrial Coolant',
        nameAr: 'سائل تبريد صناعي',
        sku: 'CLT-200',
        barcode: '6281000002002',
        categoryId: String(category._id),
        brandId: String(brand._id),
        baseUnit: 'Liter',
        baseUnitAr: 'لتر',
        purchasePrice: 50,
        sellingPrice: 90,
        minStockLevel: 5,
        maxStockLevel: 500,
        reorderPoint: 10,
        preferredSupplierId: String(supplier._id),
        trackingType: 'batch',
      });
    const serialProdRes = await request(app)
      .post('/api/v1/products')
      .set(auth)
      .send({
        companyId,
        name: 'PLC Controller',
        nameAr: 'وحدة تحكم',
        sku: 'PLC-300',
        barcode: '6281000003003',
        categoryId: String(category._id),
        brandId: String(brand._id),
        baseUnit: 'Unit',
        baseUnitAr: 'وحدة',
        purchasePrice: 400,
        sellingPrice: 650,
        minStockLevel: 2,
        maxStockLevel: 200,
        reorderPoint: 5,
        preferredSupplierId: String(supplier._id),
        trackingType: 'serial',
      });

    return {
      companyId,
      token,
      auth,
      supplierId: String(supplier._id),
      wh1Id: String(wh1._id),
      wh2Id: String(wh2._id),
      loc1Id: String(loc1._id),
      loc1AltId: String(loc1Alt._id),
      loc1BlockedId: String(loc1Blocked._id),
      loc2Id: String(loc2._id),
      productId: standardProdRes.body.data._id as string,
      batchProductId: batchProdRes.body.data._id as string,
      serialProductId: serialProdRes.body.data._id as string,
    };
  }

  async function receiveInitialStock(
    auth: { Authorization: string },
    opts: {
      supplierId: string;
      warehouseId: string;
      locationId: string;
      productId: string;
      qty: number;
      unitCost?: number;
      batchNumber?: string;
      expiryDate?: string;
      serialNumbers?: string[];
      keySuffix: string;
    }
  ) {
    const grn = await request(app)
      .post('/api/v1/goods-receipts')
      .set(auth)
      .send({
        supplierId: opts.supplierId,
        warehouseId: opts.warehouseId,
        items: [
          {
            productId: opts.productId,
            locationId: opts.locationId,
            receivedQty: opts.qty,
            unitCost: opts.unitCost ?? 100,
            batchNumber: opts.batchNumber,
            expiryDate: opts.expiryDate,
            serialNumbers: opts.serialNumbers,
          },
        ],
      })
      .expect(201);
    const grnId = grn.body.data._id as string;
    await request(app).post(`/api/v1/goods-receipts/${grnId}/inspect`).set(auth).send({}).expect(200);
    await request(app)
      .post(`/api/v1/goods-receipts/${grnId}/post`)
      .set(auth)
      .send({ idempotencyKey: `seed-${opts.keySuffix}` })
      .expect(201);
    return grnId;
  }

  describe('1. Purchase Orders & Goods Receipts (PO & GRN)', () => {
    it('supports PO draft update, blocks duplicate products / post-partial cancel, and never alters StockBalance directly', async () => {
      expect(replicaAvailable).toBe(true);
      const env = await seedEnv();

      // Reject duplicate product lines
      const dupRes = await request(app)
        .post('/api/v1/purchase-orders')
        .set(env.auth)
        .send({
          supplierId: env.supplierId,
          warehouseId: env.wh1Id,
          items: [
            { productId: env.productId, orderedQty: 10, unitPrice: 100 },
            { productId: env.productId, orderedQty: 5, unitPrice: 95 },
          ],
        });
      expect(dupRes.status).toBe(400);

      // Create draft PO
      const poRes = await request(app)
        .post('/api/v1/purchase-orders')
        .set(env.auth)
        .send({
          supplierId: env.supplierId,
          warehouseId: env.wh1Id,
          items: [{ productId: env.productId, orderedQty: 20, unitPrice: 100, taxRate: 15 }],
        })
        .expect(201);
      const poId = poRes.body.data._id as string;

      // Edit draft PO quantity & warehouse
      const patchRes = await request(app)
        .patch(`/api/v1/purchase-orders/${poId}`)
        .set(env.auth)
        .send({
          warehouseId: env.wh2Id,
          notes: 'Updated hub',
          items: [{ productId: env.productId, orderedQty: 30, unitPrice: 110, taxRate: 15 }],
        })
        .expect(200);
      expect(patchRes.body.data.items[0].orderedQty).toBe(30);
      expect(patchRes.body.data.totalAmount).toBe(3795);

      // Submit & Approve PO (never creates StockBalance)
      await request(app).post(`/api/v1/purchase-orders/${poId}/submit`).set(env.auth).expect(200);
      await request(app).post(`/api/v1/purchase-orders/${poId}/approve`).set(env.auth).expect(200);
      expect(await StockBalanceModel.countDocuments({ companyId: env.companyId })).toBe(0);

      // Non-draft PO edit rejected
      await request(app)
        .patch(`/api/v1/purchase-orders/${poId}`)
        .set(env.auth)
        .send({ notes: 'Too late' })
        .expect(409);

      // Receive 10 units on WH2 -> partially_received (supplierId omitted -> auto-derived from PO)
      const grn1 = await request(app)
        .post('/api/v1/goods-receipts')
        .set(env.auth)
        .send({
          purchaseOrderId: poId,
          warehouseId: env.wh2Id,
          items: [{ productId: env.productId, locationId: env.loc2Id, receivedQty: 10, unitCost: 110 }],
        })
        .expect(201);
      const grn1Id = grn1.body.data._id as string;
      await request(app).post(`/api/v1/goods-receipts/${grn1Id}/inspect`).set(env.auth).send({}).expect(200);
      await request(app)
        .post(`/api/v1/goods-receipts/${grn1Id}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'po-grn1' })
        .expect(201);

      const poMid = await request(app).get(`/api/v1/purchase-orders/${poId}`).set(env.auth).expect(200);
      expect(poMid.body.data.status).toBe('partially_received');
      expect(poMid.body.data.items[0].remainingQty).toBe(20);

      // Cannot cancel partially received PO
      await request(app).post(`/api/v1/purchase-orders/${poId}/cancel`).set(env.auth).expect(409);
    });

    it('enforces GRN QC inspection gate, failed QC 0-accepted guard, PO over-receiving policy, and batch/serial tracking', async () => {
      expect(replicaAvailable).toBe(true);
      const env = await seedEnv();

      const poRes = await request(app)
        .post('/api/v1/purchase-orders')
        .set(env.auth)
        .send({
          supplierId: env.supplierId,
          warehouseId: env.wh1Id,
          items: [
            { productId: env.batchProductId, orderedQty: 10, unitPrice: 50 },
            { productId: env.serialProductId, orderedQty: 2, unitPrice: 400 },
          ],
        })
        .expect(201);
      const poId = poRes.body.data._id as string;
      await request(app).post(`/api/v1/purchase-orders/${poId}/submit`).set(env.auth).expect(200);
      await request(app).post(`/api/v1/purchase-orders/${poId}/approve`).set(env.auth).expect(200);

      // Over-receiving rejected by default
      await request(app)
        .post('/api/v1/goods-receipts')
        .set(env.auth)
        .send({
          purchaseOrderId: poId,
          warehouseId: env.wh1Id,
          items: [
            {
              productId: env.batchProductId,
              locationId: env.loc1Id,
              receivedQty: 12,
              unitCost: 50,
              batchNumber: 'B-OVER',
              expiryDate: '2028-12-31',
            },
          ],
        })
        .expect(409);

      // Create valid GRN for batch + serial products
      const grnRes = await request(app)
        .post('/api/v1/goods-receipts')
        .set(env.auth)
        .send({
          purchaseOrderId: poId,
          warehouseId: env.wh1Id,
          items: [
            {
              productId: env.batchProductId,
              locationId: env.loc1Id,
              receivedQty: 10,
              unitCost: 50,
              batchNumber: 'B-2028-01',
              expiryDate: '2028-12-31',
            },
            {
              productId: env.serialProductId,
              locationId: env.loc1Id,
              receivedQty: 2,
              unitCost: 400,
              serialNumbers: ['SN-P3-001', 'SN-P3-002'],
            },
          ],
        })
        .expect(201);
      const grnId = grnRes.body.data._id as string;
      const batchItemId = grnRes.body.data.items[0]._id as string;
      const serialItemId = grnRes.body.data.items[1]._id as string;

      // Cannot post uninspected draft GRN
      await request(app)
        .post(`/api/v1/goods-receipts/${grnId}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'uninspected-block' })
        .expect(409);

      // Failed QC cannot carry acceptedQty > 0
      await request(app)
        .post(`/api/v1/goods-receipts/${grnId}/inspect`)
        .set(env.auth)
        .send({
          items: [
            { itemId: batchItemId, inspectionStatus: 'failed', acceptedQty: 5, rejectedQty: 5 },
          ],
        })
        .expect(400);

      // Pass inspection on batch & serial items -> approve -> post
      await request(app)
        .post(`/api/v1/goods-receipts/${grnId}/inspect`)
        .set(env.auth)
        .send({
          items: [
            { itemId: batchItemId, inspectionStatus: 'passed', acceptedQty: 10, rejectedQty: 0 },
            { itemId: serialItemId, inspectionStatus: 'passed', acceptedQty: 2, rejectedQty: 0 },
          ],
        })
        .expect(200);

      const postRes = await request(app)
        .post(`/api/v1/goods-receipts/${grnId}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'grn-tracked-post-1' })
        .expect(201);
      expect(postRes.body.data.receipt.status).toBe('posted');

      // Verify Batch + SerialNumber records + PO completion
      const batch = await BatchModel.findOne({ companyId: env.companyId, batchNumber: 'B-2028-01' }).lean();
      expect(batch?.quantity).toBe(10);
      const serials = await SerialNumberModel.find({
        companyId: env.companyId,
        serialNumber: { $in: ['SN-P3-001', 'SN-P3-002'] },
      }).lean();
      expect(serials).toHaveLength(2);
      expect(serials.every((s) => s.status === 'available')).toBe(true);

      // Enable allowOverReceiving and receive extra batch units on another PO test
      await StoreSettingsModel.updateOne({ companyId: env.companyId }, { allowOverReceiving: true });
      const poOverRes = await request(app)
        .post('/api/v1/purchase-orders')
        .set(env.auth)
        .send({
          supplierId: env.supplierId,
          warehouseId: env.wh1Id,
          items: [{ productId: env.productId, orderedQty: 5, unitPrice: 100 }],
        })
        .expect(201);
      const poOverId = poOverRes.body.data._id as string;
      await request(app).post(`/api/v1/purchase-orders/${poOverId}/submit`).set(env.auth).expect(200);
      await request(app).post(`/api/v1/purchase-orders/${poOverId}/approve`).set(env.auth).expect(200);

      const overGrn = await request(app)
        .post('/api/v1/goods-receipts')
        .set(env.auth)
        .send({
          purchaseOrderId: poOverId,
          warehouseId: env.wh1Id,
          items: [{ productId: env.productId, locationId: env.loc1Id, receivedQty: 8, unitCost: 100 }],
        })
        .expect(201);
      await request(app)
        .post(`/api/v1/goods-receipts/${overGrn.body.data._id}/inspect`)
        .set(env.auth)
        .send({})
        .expect(200);
      await request(app)
        .post(`/api/v1/goods-receipts/${overGrn.body.data._id}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'over-rcv-ok' })
        .expect(201);
      const poOverAfter = await request(app)
        .get(`/api/v1/purchase-orders/${poOverId}`)
        .set(env.auth)
        .expect(200);
      expect(poOverAfter.body.data.status).toBe('completed');
    });
  });

  describe('2. Stock Issues (Reservations, Policies, Cancel, Reversal)', () => {
    it('blocks insufficient stock when autoReserveOnApproval is false (unless allowNegativeStock), consumes/releases reservations, and enforces idempotent single reversal', async () => {
      expect(replicaAvailable).toBe(true);
      const env = await seedEnv();

      await receiveInitialStock(env.auth, {
        supplierId: env.supplierId,
        warehouseId: env.wh1Id,
        locationId: env.loc1Id,
        productId: env.productId,
        qty: 25,
        keySuffix: 'issue-base',
      });

      // Disable autoReserveOnApproval -> approve check still validates availableQty
      await StoreSettingsModel.updateOne(
        { companyId: env.companyId },
        { autoReserveOnApproval: false, allowNegativeStock: false }
      );
      const overIssue = await request(app)
        .post('/api/v1/stock-issues')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          reason: 'Production',
          items: [{ productId: env.productId, locationId: env.loc1Id, requestedQty: 30 }],
        })
        .expect(201);
      await request(app)
        .post(`/api/v1/stock-issues/${overIssue.body.data._id}/submit`)
        .set(env.auth)
        .expect(200);
      await request(app)
        .post(`/api/v1/stock-issues/${overIssue.body.data._id}/approve`)
        .set(env.auth)
        .expect(409);

      // Re-enable autoReserveOnApproval -> reserve on approve & release on cancel
      await StoreSettingsModel.updateOne({ companyId: env.companyId }, { autoReserveOnApproval: true });
      const cancelIssue = await request(app)
        .post('/api/v1/stock-issues')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          reason: 'Maintenance',
          items: [{ productId: env.productId, locationId: env.loc1Id, requestedQty: 10 }],
        })
        .expect(201);
      const cancelIssueId = cancelIssue.body.data._id as string;
      await request(app).post(`/api/v1/stock-issues/${cancelIssueId}/submit`).set(env.auth).expect(200);
      await request(app).post(`/api/v1/stock-issues/${cancelIssueId}/approve`).set(env.auth).expect(200);

      let bal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1Id,
      }).lean();
      expect(bal?.reservedQty).toBe(10);
      expect(bal?.availableQty).toBe(15);

      await request(app).post(`/api/v1/stock-issues/${cancelIssueId}/cancel`).set(env.auth).expect(200);
      bal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1Id,
      }).lean();
      expect(bal?.reservedQty).toBe(0);
      expect(bal?.availableQty).toBe(25);

      // Approve & post issue (consumes reservation cleanly)
      const okIssue = await request(app)
        .post('/api/v1/stock-issues')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          reason: 'Sales Fulfillment',
          items: [{ productId: env.productId, locationId: env.loc1Id, requestedQty: 12 }],
        })
        .expect(201);
      const okIssueId = okIssue.body.data._id as string;
      await request(app).post(`/api/v1/stock-issues/${okIssueId}/submit`).set(env.auth).expect(200);
      await request(app).post(`/api/v1/stock-issues/${okIssueId}/approve`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/stock-issues/${okIssueId}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'iss-post-1' })
        .expect(201);

      bal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1Id,
      }).lean();
      expect(bal?.onHandQty).toBe(13);
      expect(bal?.reservedQty).toBe(0);

      // Reverse with idempotency + verify replay + double reversal with different key blocked
      const rev1 = await request(app)
        .post(`/api/v1/stock-issues/${okIssueId}/reverse`)
        .set(env.auth)
        .send({ idempotencyKey: 'iss-rev-1', reason: 'Wrong customer order' })
        .expect(200);
      expect(rev1.body.data.idempotentReplay).toBe(false);

      const revReplay = await request(app)
        .post(`/api/v1/stock-issues/${okIssueId}/reverse`)
        .set(env.auth)
        .send({ idempotencyKey: 'iss-rev-1', reason: 'Wrong customer order' })
        .expect(200);
      expect(revReplay.body.data.idempotentReplay).toBe(true);

      await request(app)
        .post(`/api/v1/stock-issues/${okIssueId}/reverse`)
        .set(env.auth)
        .send({ idempotencyKey: 'iss-rev-2', reason: 'Duplicate attempt' })
        .expect(409);

      bal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1Id,
      }).lean();
      expect(bal?.onHandQty).toBe(25);
      expect(bal?.availableQty).toBe(25);
    });
  });

  describe('3. Stock Transfers (Same-WH Guard, In-Transit, Idempotent Receive, Discrepancy & Reversal)', () => {
    it('enforces transfer lifecycle, partial + idempotent receive, discrepancy closure, and dispatch reversal', async () => {
      expect(replicaAvailable).toBe(true);
      const env = await seedEnv();

      await receiveInitialStock(env.auth, {
        supplierId: env.supplierId,
        warehouseId: env.wh1Id,
        locationId: env.loc1Id,
        productId: env.productId,
        qty: 50,
        keySuffix: 'trf-base',
      });

      // Same-warehouse transfer rejected
      await request(app)
        .post('/api/v1/stock-transfers')
        .set(env.auth)
        .send({
          sourceWarehouseId: env.wh1Id,
          destinationWarehouseId: env.wh1Id,
          items: [
            {
              productId: env.productId,
              sourceLocationId: env.loc1Id,
              destinationLocationId: env.loc1AltId,
              requestedQty: 5,
            },
          ],
        })
        .expect(400);

      // Blocked destination/source location rejected
      await request(app)
        .post('/api/v1/stock-transfers')
        .set(env.auth)
        .send({
          sourceWarehouseId: env.wh1Id,
          destinationWarehouseId: env.wh2Id,
          items: [
            {
              productId: env.productId,
              sourceLocationId: env.loc1BlockedId,
              destinationLocationId: env.loc2Id,
              requestedQty: 5,
            },
          ],
        })
        .expect(400);

      // Transfer 1: create -> submit -> approve (reserves) -> dispatch -> partial idempotent receive -> close discrepancy
      const trf1Res = await request(app)
        .post('/api/v1/stock-transfers')
        .set(env.auth)
        .send({
          sourceWarehouseId: env.wh1Id,
          destinationWarehouseId: env.wh2Id,
          items: [
            {
              productId: env.productId,
              sourceLocationId: env.loc1Id,
              destinationLocationId: env.loc2Id,
              requestedQty: 20,
            },
          ],
        })
        .expect(201);
      const trf1Id = trf1Res.body.data._id as string;
      const trf1ItemId = trf1Res.body.data.items[0]._id as string;

      await request(app).post(`/api/v1/stock-transfers/${trf1Id}/submit`).set(env.auth).expect(200);
      await request(app).post(`/api/v1/stock-transfers/${trf1Id}/approve`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/stock-transfers/${trf1Id}/dispatch`)
        .set(env.auth)
        .send({ idempotencyKey: 'trf1-disp' })
        .expect(200);

      // Source decreased by 20; destination has inTransitQty=20, availableQty=0
      let dstBal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        warehouseId: env.wh2Id,
        locationId: env.loc2Id,
      }).lean();
      expect(dstBal?.inTransitQty).toBe(20);
      expect(dstBal?.availableQty).toBe(0);

      // Partial receive 15 units
      const rcv1 = await request(app)
        .post(`/api/v1/stock-transfers/${trf1Id}/receive`)
        .set(env.auth)
        .send({
          idempotencyKey: 'trf1-rcv-part',
          items: [{ itemId: trf1ItemId, receiveQty: 15 }],
        })
        .expect(200);
      expect(rcv1.body.data.idempotentReplay).toBe(false);
      expect(rcv1.body.data.transfer.status).toBe('partially_received');

      // Replay exact partial receive key -> MUST NOT double receive
      const rcv1Replay = await request(app)
        .post(`/api/v1/stock-transfers/${trf1Id}/receive`)
        .set(env.auth)
        .send({
          idempotencyKey: 'trf1-rcv-part',
          items: [{ itemId: trf1ItemId, receiveQty: 15 }],
        })
        .expect(200);
      expect(rcv1Replay.body.data.idempotentReplay).toBe(true);

      dstBal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        warehouseId: env.wh2Id,
        locationId: env.loc2Id,
      }).lean();
      expect(dstBal?.onHandQty).toBe(15);
      expect(dstBal?.inTransitQty).toBe(5);

      // Close discrepancy of 5 lost units
      await request(app)
        .post(`/api/v1/stock-transfers/${trf1Id}/close-discrepancy`)
        .set(env.auth)
        .send({ reason: '5 units damaged in carrier transit' })
        .expect(200);

      dstBal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        warehouseId: env.wh2Id,
        locationId: env.loc2Id,
      }).lean();
      expect(dstBal?.inTransitQty).toBe(0);

      // Transfer 2: dispatch -> reverse in-transit transfer back to WH1
      const trf2Res = await request(app)
        .post('/api/v1/stock-transfers')
        .set(env.auth)
        .send({
          sourceWarehouseId: env.wh1Id,
          destinationWarehouseId: env.wh2Id,
          items: [
            {
              productId: env.productId,
              sourceLocationId: env.loc1Id,
              destinationLocationId: env.loc2Id,
              requestedQty: 10,
            },
          ],
        })
        .expect(201);
      const trf2Id = trf2Res.body.data._id as string;
      await request(app).post(`/api/v1/stock-transfers/${trf2Id}/approve`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/stock-transfers/${trf2Id}/dispatch`)
        .set(env.auth)
        .send({ idempotencyKey: 'trf2-disp' })
        .expect(200);

      await request(app)
        .post(`/api/v1/stock-transfers/${trf2Id}/reverse`)
        .set(env.auth)
        .send({ idempotencyKey: 'trf2-rev', reason: 'Truck turned back due to weather' })
        .expect(200);

      const srcBalAfter = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        warehouseId: env.wh1Id,
        locationId: env.loc1Id,
      }).lean();
      expect(srcBalAfter?.onHandQty).toBe(30); // 50 - 20 (trf1) - 10 (trf2) + 10 (trf2 rev)
    });
  });

  describe('4. Stock Adjustments (Validation, Rollback, Serial/Batch, Reversal)', () => {
    it('enforces adjustment sign rules, serial/batch tracking, atomic mid-tx rollback, and reversal', async () => {
      expect(replicaAvailable).toBe(true);
      const env = await seedEnv();

      await receiveInitialStock(env.auth, {
        supplierId: env.supplierId,
        warehouseId: env.wh1Id,
        locationId: env.loc1Id,
        productId: env.productId,
        qty: 10,
        keySuffix: 'adj-base',
      });

      // Sign mismatch: 'increase' with negative delta -> 400; 'damage' with positive delta -> 400
      await request(app)
        .post('/api/v1/stock-adjustments')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          adjustmentType: 'increase',
          reason: 'Invalid negative increase',
          items: [{ productId: env.productId, locationId: env.loc1Id, quantityDelta: -2 }],
        })
        .expect(400);

      await request(app)
        .post('/api/v1/stock-adjustments')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          adjustmentType: 'damage',
          reason: 'Invalid positive damage',
          items: [{ productId: env.productId, locationId: env.loc1Id, quantityDelta: 3 }],
        })
        .expect(400);

      // Atomic rollback: 2-line correction where line 1 adds +5 to loc1Alt and line 2 deducts -50 from loc1 (insufficient)
      const rollbackAdj = await request(app)
        .post('/api/v1/stock-adjustments')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          adjustmentType: 'correction',
          reason: 'Atomic rollback test',
          items: [
            { productId: env.productId, locationId: env.loc1AltId, quantityDelta: 5 },
            { productId: env.productId, locationId: env.loc1Id, quantityDelta: -50 },
          ],
        })
        .expect(201);
      const rbId = rollbackAdj.body.data._id as string;
      await request(app).post(`/api/v1/stock-adjustments/${rbId}/submit`).set(env.auth).expect(200);
      await request(app).post(`/api/v1/stock-adjustments/${rbId}/approve`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/stock-adjustments/${rbId}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'adj-rb-1' })
        .expect(409);

      // Verify line 1 was completely rolled back!
      const altBal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1AltId,
      }).lean();
      expect(altBal).toBeNull();

      // Serial-tracked positive adjustment + reversal
      const serAdj = await request(app)
        .post('/api/v1/stock-adjustments')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          adjustmentType: 'increase',
          reason: 'Found extra PLC unit in audit',
          items: [
            {
              productId: env.serialProductId,
              locationId: env.loc1Id,
              quantityDelta: 1,
              serialNumbers: ['SN-ADJ-999'],
            },
          ],
        })
        .expect(201);
      const serAdjId = serAdj.body.data._id as string;
      await request(app).post(`/api/v1/stock-adjustments/${serAdjId}/approve`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/stock-adjustments/${serAdjId}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'adj-ser-post' })
        .expect(201);

      let plcBal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.serialProductId,
        locationId: env.loc1Id,
      }).lean();
      expect(plcBal?.onHandQty).toBe(1);

      await request(app)
        .post(`/api/v1/stock-adjustments/${serAdjId}/reverse`)
        .set(env.auth)
        .send({ idempotencyKey: 'adj-ser-rev', reason: 'Serial belonged to demo kit' })
        .expect(200);

      plcBal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.serialProductId,
        locationId: env.loc1Id,
      }).lean();
      expect(plcBal?.onHandQty).toBe(0);
    });
  });

  describe('5. Stock Counting & Returns (Blind Count, Concurrent Detection, Selective Restock & Reversal)', () => {
    it('masks blind count systemQty, tracks batch snapshot & mid-count concurrent movements, supports recount & approve', async () => {
      expect(replicaAvailable).toBe(true);
      const env = await seedEnv();

      await receiveInitialStock(env.auth, {
        supplierId: env.supplierId,
        warehouseId: env.wh1Id,
        locationId: env.loc1Id,
        productId: env.batchProductId,
        qty: 30,
        batchNumber: 'B-SC-01',
        expiryDate: '2028-06-30',
        keySuffix: 'sc-batch',
      });

      const scRes = await request(app)
        .post('/api/v1/stock-counts')
        .set(env.auth)
        .send({
          countType: 'warehouse',
          warehouseId: env.wh1Id,
          blindCounting: true,
        })
        .expect(201);
      const scId = scRes.body.data._id as string;
      // Blind count hides systemQty during in_progress
      expect(scRes.body.data.items[0].systemQty).toBeUndefined();
      expect(scRes.body.data.items[0].batchNumber).toBe('B-SC-01');
      const scItemId = scRes.body.data.items[0]._id as string;

      // Perform a concurrent stock movement on the SAME batch product & location while stock count is open!
      await receiveInitialStock(env.auth, {
        supplierId: env.supplierId,
        warehouseId: env.wh1Id,
        locationId: env.loc1Id,
        productId: env.batchProductId,
        qty: 5,
        batchNumber: 'B-SC-01',
        expiryDate: '2028-06-30',
        keySuffix: 'sc-concurrent-mv',
      });

      // Record physical count of 27 (variance = -3 vs snapshot 30)
      await request(app)
        .post(`/api/v1/stock-counts/${scId}/counts`)
        .set(env.auth)
        .send({ counts: [{ itemId: scItemId, physicalQty: 27, varianceReason: 'Spillage' }] })
        .expect(200);
      await request(app).post(`/api/v1/stock-counts/${scId}/submit`).set(env.auth).expect(200);

      // Request recount -> re-record 28 -> submit -> approve -> reconcile
      await request(app)
        .post(`/api/v1/stock-counts/${scId}/recount`)
        .set(env.auth)
        .send({ itemIds: [scItemId], notes: 'Recount spilled drum' })
        .expect(200);
      await request(app)
        .post(`/api/v1/stock-counts/${scId}/counts`)
        .set(env.auth)
        .send({ counts: [{ itemId: scItemId, physicalQty: 28, varianceReason: 'Verified spillage' }] })
        .expect(200);
      await request(app).post(`/api/v1/stock-counts/${scId}/submit`).set(env.auth).expect(200);
      await request(app).post(`/api/v1/stock-counts/${scId}/approve`).set(env.auth).expect(200);

      const recRes = await request(app)
        .post(`/api/v1/stock-counts/${scId}/reconcile`)
        .set(env.auth)
        .send({ idempotencyKey: 'sc-rec-1', notes: 'Post verified variance' })
        .expect(201);
      expect(recRes.body.data.concurrentMovementsCount).toBeGreaterThanOrEqual(1);

      // Idempotent replay returns 200 without re-adjusting
      const recReplay = await request(app)
        .post(`/api/v1/stock-counts/${scId}/reconcile`)
        .set(env.auth)
        .send({ idempotencyKey: 'sc-rec-1', notes: 'Post verified variance' })
        .expect(200);
      expect(recReplay.body.data.idempotentReplay).toBe(true);

      const batchAfter = await BatchModel.findOne({
        companyId: env.companyId,
        batchNumber: 'B-SC-01',
      }).lean();
      expect(batchAfter?.quantity).toBe(33); // 30 + 5 concurrent - 2 variance
    });

    it('blocks Return approval while under_inspection, restricts restocking to good+approved lines, and supports Return reversal', async () => {
      expect(replicaAvailable).toBe(true);
      const env = await seedEnv();

      const retRes = await request(app)
        .post('/api/v1/returns')
        .set(env.auth)
        .send({
          returnType: 'customer_return',
          warehouseId: env.wh1Id,
          reason: 'Customer return batch inspection',
          items: [
            { productId: env.productId, locationId: env.loc1Id, quantity: 4 },
            { productId: env.productId, locationId: env.loc1AltId, quantity: 3 },
          ],
        })
        .expect(201);
      const retId = retRes.body.data._id as string;
      const itemGoodId = retRes.body.data.items[0]._id as string;
      const itemDmgId = retRes.body.data.items[1]._id as string;

      await request(app).post(`/api/v1/returns/${retId}/submit`).set(env.auth).expect(200);

      // Cannot approve while items remain 'under_inspection'
      await request(app)
        .post(`/api/v1/returns/${retId}/decide`)
        .set(env.auth)
        .send({ decision: 'approved' })
        .expect(409);

      // Inspect: item 1 good+restockApproved, item 2 damaged+not approved
      await request(app)
        .post(`/api/v1/returns/${retId}/inspect`)
        .set(env.auth)
        .send({
          items: [
            { itemId: itemGoodId, condition: 'good', restockApproved: true },
            { itemId: itemDmgId, condition: 'damaged', restockApproved: false },
          ],
        })
        .expect(200);

      await request(app)
        .post(`/api/v1/returns/${retId}/decide`)
        .set(env.auth)
        .send({ decision: 'approved' })
        .expect(200);

      const postRetRes = await request(app)
        .post(`/api/v1/returns/${retId}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'ret-post-1' })
        .expect(201);
      expect(postRetRes.body.data.nonRestockedLines).toBe(1);

      const goodBal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1Id,
      }).lean();
      expect(goodBal?.availableQty).toBe(4);

      const dmgBal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1AltId,
      }).lean();
      expect(dmgBal).toBeNull();

      // Reverse posted return -> both good & damaged restored cleanly
      await request(app)
        .post(`/api/v1/returns/${retId}/reverse`)
        .set(env.auth)
        .send({ idempotencyKey: 'ret-rev-1', reason: 'Misattributed RMA' })
        .expect(200);

      const goodBalAfter = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1Id,
      }).lean();
      expect(goodBalAfter?.availableQty).toBe(0);

      // Supplier return outbound deduction + reversal
      await receiveInitialStock(env.auth, {
        supplierId: env.supplierId,
        warehouseId: env.wh1Id,
        locationId: env.loc1Id,
        productId: env.productId,
        qty: 5,
        keySuffix: 'sup-ret-base',
      });
      const supRet = await request(app)
        .post('/api/v1/returns')
        .set(env.auth)
        .send({
          returnType: 'supplier_return',
          warehouseId: env.wh1Id,
          supplierId: env.supplierId,
          reason: 'Defective vendor lot',
          items: [{ productId: env.productId, locationId: env.loc1Id, quantity: 2 }],
        })
        .expect(201);
      const supRetId = supRet.body.data._id as string;
      await request(app).post(`/api/v1/returns/${supRetId}/submit`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/returns/${supRetId}/inspect`)
        .set(env.auth)
        .send({ items: [{ itemId: supRet.body.data.items[0]._id, condition: 'damaged', restockApproved: false }] })
        .expect(200);
      await request(app)
        .post(`/api/v1/returns/${supRetId}/decide`)
        .set(env.auth)
        .send({ decision: 'approved' })
        .expect(200);
      await request(app)
        .post(`/api/v1/returns/${supRetId}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'sup-ret-post' })
        .expect(201);

      const balAfterSupRet = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1Id,
      }).lean();
      expect(balAfterSupRet?.onHandQty).toBe(3);

      await request(app)
        .post(`/api/v1/returns/${supRetId}/reverse`)
        .set(env.auth)
        .send({ idempotencyKey: 'sup-ret-rev', reason: 'Vendor rejected RMA' })
        .expect(200);
      const balAfterSupRev = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1Id,
      }).lean();
      expect(balAfterSupRev?.onHandQty).toBe(5);
    });
  });

  describe('6. Authorization, Tenant/Warehouse Isolation & Concurrency Races', () => {
    it('enforces 401/403 RBAC, WH scoping across all 7 operational engines, cross-company 403, and serializes concurrent outbound issues', async () => {
      expect(replicaAvailable).toBe(true);
      const env = await seedEnv();

      await receiveInitialStock(env.auth, {
        supplierId: env.supplierId,
        warehouseId: env.wh1Id,
        locationId: env.loc1Id,
        productId: env.productId,
        qty: 10,
        keySuffix: 'conc-base',
      });

      // Unauthenticated 401
      await request(app).get('/api/v1/purchase-orders').expect(401);
      await request(app).get('/api/v1/stock-transfers').expect(401);
      await request(app).get('/api/v1/stock-counts').expect(401);

      // Create WH1-only Stock Operator
      const rolesRes = await request(app).get('/api/v1/roles').set(env.auth).expect(200);
      const opRole = (rolesRes.body.data as Array<{ _id: string; name: string }>).find(
        (r) => r.name === 'Stock Operator'
      )!;
      await request(app)
        .post('/api/v1/users')
        .set(env.auth)
        .send({
          fullName: 'WH1 Operator',
          fullNameAr: 'مشغل 1',
          email: 'op1@p3.test',
          password: 'Op#Password1',
          roleId: opRole._id,
          scopeType: 'warehouse',
          scopedWarehouseIds: [env.wh1Id],
        })
        .expect(201);
      const opLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'op1@p3.test', password: 'Op#Password1' })
        .expect(200);
      const opAuth = { Authorization: `Bearer ${opLogin.body.data.accessToken}` };

      // Operator cannot create operational doc in WH2 (403)
      await request(app)
        .post('/api/v1/stock-issues')
        .set(opAuth)
        .send({
          warehouseId: env.wh2Id,
          reason: 'Out of scope',
          items: [{ productId: env.productId, locationId: env.loc2Id, requestedQty: 1 }],
        })
        .expect(403);

      // Operator lacks approval permission on WH1 docs (403)
      const poWh1 = await request(app)
        .post('/api/v1/purchase-orders')
        .set(env.auth)
        .send({
          supplierId: env.supplierId,
          warehouseId: env.wh1Id,
          items: [{ productId: env.productId, orderedQty: 5, unitPrice: 100 }],
        })
        .expect(201);
      await request(app)
        .post(`/api/v1/purchase-orders/${poWh1.body.data._id}/approve`)
        .set(opAuth)
        .expect(403);

      // Cross-company isolation
      const compB = await CompanyModel.create({
        code: 'COMP-B-P3',
        name: 'Beta P3',
        nameAr: 'بيتا',
        defaultCurrency: 'USD',
        status: 'active',
      });
      await syncPermissionsAndDefaultRoles(String(compB._id));
      const roleB = await RoleModel.findOne({ companyId: compB._id, name: 'Company Admin' }).lean();
      const adminHash = (
        await UserModel.findOne({ email: 'p3@stockflow.test' }).select('+passwordHash').lean()
      )!.passwordHash;
      await UserModel.create({
        companyId: compB._id,
        fullName: 'Beta Admin',
        fullNameAr: 'مدير بيتا',
        email: 'beta@p3.test',
        passwordHash: adminHash,
        roleId: roleB!._id,
        scopeType: 'company',
        status: 'active',
      });
      const betaLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'beta@p3.test', password: 'Phase3#Password1' })
        .expect(200);
      const betaAuth = { Authorization: `Bearer ${betaLogin.body.data.accessToken}` };
      await request(app).get(`/api/v1/purchase-orders/${poWh1.body.data._id}`).set(betaAuth).expect(404);
      await request(app)
        .get('/api/v1/stock-issues')
        .set(betaAuth)
        .query({ companyId: env.companyId })
        .expect(403);

      // Concurrent race: two unreserved Stock Issues (autoReserveOnApproval: false), each asking 7 out of 10 on hand
      await StoreSettingsModel.updateOne(
        { companyId: env.companyId },
        { autoReserveOnApproval: false, allowNegativeStock: false }
      );
      const issA = await request(app)
        .post('/api/v1/stock-issues')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          reason: 'Race A',
          items: [{ productId: env.productId, locationId: env.loc1Id, requestedQty: 7 }],
        })
        .expect(201);
      const issB = await request(app)
        .post('/api/v1/stock-issues')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          reason: 'Race B',
          items: [{ productId: env.productId, locationId: env.loc1Id, requestedQty: 7 }],
        })
        .expect(201);
      await request(app).post(`/api/v1/stock-issues/${issA.body.data._id}/approve`).set(env.auth).expect(200);
      await request(app).post(`/api/v1/stock-issues/${issB.body.data._id}/approve`).set(env.auth).expect(200);

      const [postA, postB] = await Promise.all([
        request(app)
          .post(`/api/v1/stock-issues/${issA.body.data._id}/post`)
          .set(env.auth)
          .send({ idempotencyKey: 'race-a' }),
        request(app)
          .post(`/api/v1/stock-issues/${issB.body.data._id}/post`)
          .set(env.auth)
          .send({ idempotencyKey: 'race-b' }),
      ]);
      const statuses = [postA.status, postB.status].sort();
      expect(statuses).toEqual([201, 409]);

      const balRace = await StockBalanceModel.findOne({
        companyId: env.companyId,
        productId: env.productId,
        locationId: env.loc1Id,
      }).lean();
      expect(balRace?.onHandQty).toBe(3); // Never goes negative
      expect(await StockReservationModel.countDocuments({ companyId: env.companyId })).toBe(0);
    });
  });

  describe('7. Full End-to-End 14-Step Integration Workflow', () => {
    it('executes connected PO -> Partial+Final GRN -> Issue -> Reversal -> Transfer -> Adjust -> Blind Count -> Return & checks final ledger', async () => {
      expect(replicaAvailable).toBe(true);
      const env = await seedEnv();

      // Step 1-2: Create, submit, approve PO for 50 units
      const po = await request(app)
        .post('/api/v1/purchase-orders')
        .set(env.auth)
        .send({
          supplierId: env.supplierId,
          warehouseId: env.wh1Id,
          items: [{ productId: env.productId, orderedQty: 50, unitPrice: 100 }],
        })
        .expect(201);
      const poId = po.body.data._id as string;
      await request(app).post(`/api/v1/purchase-orders/${poId}/submit`).set(env.auth).expect(200);
      await request(app).post(`/api/v1/purchase-orders/${poId}/approve`).set(env.auth).expect(200);

      // Step 3-4: Receive 30 then 20 against PO
      for (const [idx, qty] of [30, 20].entries()) {
        const g = await request(app)
          .post('/api/v1/goods-receipts')
          .set(env.auth)
          .send({
            purchaseOrderId: poId,
            warehouseId: env.wh1Id,
            items: [{ productId: env.productId, locationId: env.loc1Id, receivedQty: qty, unitCost: 100 }],
          })
          .expect(201);
        await request(app)
          .post(`/api/v1/goods-receipts/${g.body.data._id}/inspect`)
          .set(env.auth)
          .send({})
          .expect(200);
        await request(app)
          .post(`/api/v1/goods-receipts/${g.body.data._id}/post`)
          .set(env.auth)
          .send({ idempotencyKey: `e2e-grn-${idx}` })
          .expect(201);
      }

      // Step 5-7: Issue 10 (+50 -> 40), then issue 5 and reverse (+5 -> 40)
      const iss1 = await request(app)
        .post('/api/v1/stock-issues')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          reason: 'Order #1',
          items: [{ productId: env.productId, locationId: env.loc1Id, requestedQty: 10 }],
        })
        .expect(201);
      await request(app).post(`/api/v1/stock-issues/${iss1.body.data._id}/approve`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/stock-issues/${iss1.body.data._id}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'e2e-iss-1' })
        .expect(201);

      const iss2 = await request(app)
        .post('/api/v1/stock-issues')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          reason: 'Order #2 (mistake)',
          items: [{ productId: env.productId, locationId: env.loc1Id, requestedQty: 5 }],
        })
        .expect(201);
      await request(app).post(`/api/v1/stock-issues/${iss2.body.data._id}/approve`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/stock-issues/${iss2.body.data._id}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'e2e-iss-2' })
        .expect(201);
      await request(app)
        .post(`/api/v1/stock-issues/${iss2.body.data._id}/reverse`)
        .set(env.auth)
        .send({ idempotencyKey: 'e2e-iss-2-rev', reason: 'Cancelled before shipping' })
        .expect(200);

      // Step 8-9: Transfer 15 WH1 -> WH2 and receive in full (WH1: 25, WH2: 15)
      const trf = await request(app)
        .post('/api/v1/stock-transfers')
        .set(env.auth)
        .send({
          sourceWarehouseId: env.wh1Id,
          destinationWarehouseId: env.wh2Id,
          items: [
            {
              productId: env.productId,
              sourceLocationId: env.loc1Id,
              destinationLocationId: env.loc2Id,
              requestedQty: 15,
            },
          ],
        })
        .expect(201);
      await request(app).post(`/api/v1/stock-transfers/${trf.body.data._id}/approve`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/stock-transfers/${trf.body.data._id}/dispatch`)
        .set(env.auth)
        .send({ idempotencyKey: 'e2e-trf-disp' })
        .expect(200);
      await request(app)
        .post(`/api/v1/stock-transfers/${trf.body.data._id}/receive`)
        .set(env.auth)
        .send({ idempotencyKey: 'e2e-trf-rcv' })
        .expect(200);

      // Step 10: Stock Adjustment -2 damage in WH1 (WH1: 23)
      const adj = await request(app)
        .post('/api/v1/stock-adjustments')
        .set(env.auth)
        .send({
          warehouseId: env.wh1Id,
          adjustmentType: 'damage',
          reason: 'Dropped box',
          items: [{ productId: env.productId, locationId: env.loc1Id, quantityDelta: -2 }],
        })
        .expect(201);
      await request(app).post(`/api/v1/stock-adjustments/${adj.body.data._id}/approve`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/stock-adjustments/${adj.body.data._id}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'e2e-adj-1' })
        .expect(201);

      // Step 11-12: Stock Count in WH1 finds 22 (-1 variance -> WH1: 22)
      const sc = await request(app)
        .post('/api/v1/stock-counts')
        .set(env.auth)
        .send({ countType: 'warehouse', warehouseId: env.wh1Id, blindCounting: true })
        .expect(201);
      const scItemId = sc.body.data.items[0]._id as string;
      await request(app)
        .post(`/api/v1/stock-counts/${sc.body.data._id}/counts`)
        .set(env.auth)
        .send({ counts: [{ itemId: scItemId, physicalQty: 22, varianceReason: 'Cycle shrinkage' }] })
        .expect(200);
      await request(app).post(`/api/v1/stock-counts/${sc.body.data._id}/submit`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/stock-counts/${sc.body.data._id}/reconcile`)
        .set(env.auth)
        .send({ idempotencyKey: 'e2e-sc-rec' })
        .expect(201);

      // Step 13: Customer return +3 good units into WH1 (WH1: 25)
      const ret = await request(app)
        .post('/api/v1/returns')
        .set(env.auth)
        .send({
          returnType: 'customer_return',
          warehouseId: env.wh1Id,
          reason: 'Unopened surplus',
          items: [
            {
              productId: env.productId,
              locationId: env.loc1Id,
              quantity: 3,
              condition: 'good',
              restockApproved: true,
            },
          ],
        })
        .expect(201);
      const e2eRetId = ret.body.data._id as string;
      const e2eRetItemId = ret.body.data.items[0]._id as string;
      await request(app).post(`/api/v1/returns/${e2eRetId}/submit`).set(env.auth).expect(200);
      await request(app)
        .post(`/api/v1/returns/${e2eRetId}/inspect`)
        .set(env.auth)
        .send({ items: [{ itemId: e2eRetItemId, condition: 'good', restockApproved: true }] })
        .expect(200);
      await request(app)
        .post(`/api/v1/returns/${e2eRetId}/decide`)
        .set(env.auth)
        .send({ decision: 'approved' })
        .expect(200);
      await request(app)
        .post(`/api/v1/returns/${e2eRetId}/post`)
        .set(env.auth)
        .send({ idempotencyKey: 'e2e-ret-1' })
        .expect(201);

      // Step 14: Verify final StockBalances, PO status, StockMovements, and AuditLogs
      const wh1Bal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        warehouseId: env.wh1Id,
        locationId: env.loc1Id,
        productId: env.productId,
      }).lean();
      const wh2Bal = await StockBalanceModel.findOne({
        companyId: env.companyId,
        warehouseId: env.wh2Id,
        locationId: env.loc2Id,
        productId: env.productId,
      }).lean();
      expect(wh1Bal?.onHandQty).toBe(25);
      expect(wh1Bal?.availableQty).toBe(25);
      expect(wh2Bal?.onHandQty).toBe(15);
      expect(wh2Bal?.inTransitQty).toBe(0);

      const finalPo = await request(app).get(`/api/v1/purchase-orders/${poId}`).set(env.auth).expect(200);
      expect(finalPo.body.data.status).toBe('completed');

      const mvCount = await StockMovementModel.countDocuments({ companyId: env.companyId });
      expect(mvCount).toBeGreaterThanOrEqual(10);
      const auditCount = await AuditLogModel.countDocuments({ companyId: env.companyId });
      expect(auditCount).toBeGreaterThanOrEqual(15);
    });
  });
});
