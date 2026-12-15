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
import { nextDocumentNumber } from '../src/utils/documentNumber.js';
import {
  clearReplicaTestCollections,
  setupReplicaTestDatabase,
  teardownReplicaTestDatabase,
} from './replicaSetup.js';

const app = createApp();

describe('STOCKFLOW End-to-End Transactional Workflows (Real MongoDB Replica Set)', () => {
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

  async function seedWorkflowEnv() {
    const boot = await request(app).post('/api/v1/auth/bootstrap').send({
      companyCode: 'SF-WF',
      companyName: 'Workflow Enterprises',
      companyNameAr: 'شركة تدفقات العمل',
      fullName: 'Workflow Admin',
      fullNameAr: 'مدير العمليات',
      email: 'wf@stockflow.test',
      password: 'Workflow#Password1',
    });
    const companyId = boot.body.data.company._id as string;

    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'wf@stockflow.test',
      password: 'Workflow#Password1',
    });
    const token = login.body.data.accessToken as string;

    const category = await CategoryModel.create({
      companyId,
      code: 'CAT-WF',
      name: 'Hardware',
      nameAr: 'أجهزة',
    });
    const brand = await BrandModel.create({
      companyId,
      code: 'BRD-WF',
      name: 'Honeywell',
      nameAr: 'هانيويل',
      country: 'USA',
    });
    const supplier = await SupplierModel.create({
      companyId,
      code: 'SUP-WF',
      name: 'Global Supply Co',
      nameAr: 'شركة التوريد العالمية',
      contactPerson: 'Omar',
      phone: '+966500000001',
      email: 'supply@wf.test',
      address: 'Riyadh',
    });

    const wh1 = await WarehouseModel.create({
      companyId,
      code: 'WH-SRC',
      name: 'Primary Warehouse',
      nameAr: 'المستودع الرئيسي',
      branchName: 'Riyadh',
      address: 'Gate 1',
      managerName: 'Ali',
      phone: '+966110000111',
      email: 'src@wf.test',
      capacityUnits: 10000,
    });
    const wh2 = await WarehouseModel.create({
      companyId,
      code: 'WH-DST',
      name: 'Jeddah Hub',
      nameAr: 'فرع جدة',
      branchName: 'Jeddah',
      address: 'Port Rd',
      managerName: 'Sami',
      phone: '+966120000222',
      email: 'dst@wf.test',
      capacityUnits: 10000,
    });

    const loc1 = await WarehouseLocationModel.create({
      companyId,
      warehouseId: wh1._id,
      level: 'zone',
      code: 'Z-A',
      fullPath: 'Z-A',
      name: 'Zone A',
      locationType: 'picking',
      capacityUnits: 5000,
    });
    const loc2 = await WarehouseLocationModel.create({
      companyId,
      warehouseId: wh2._id,
      level: 'zone',
      code: 'Z-B',
      fullPath: 'Z-B',
      name: 'Zone B',
      locationType: 'receiving',
      capacityUnits: 5000,
    });

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        companyId,
        name: 'Thermal Label Printer',
        nameAr: 'طابعة ملصقات حرارية',
        sku: 'PRT-TH-100',
        barcode: '6281009990012',
        categoryId: String(category._id),
        brandId: String(brand._id),
        baseUnit: 'Unit',
        baseUnitAr: 'وحدة',
        purchasePrice: 200,
        sellingPrice: 320,
        minStockLevel: 5,
        maxStockLevel: 500,
        reorderPoint: 10,
        preferredSupplierId: String(supplier._id),
        trackingType: 'none',
      });

    return {
      companyId,
      token,
      supplierId: String(supplier._id),
      wh1Id: String(wh1._id),
      wh2Id: String(wh2._id),
      loc1Id: String(loc1._id),
      loc2Id: String(loc2._id),
      productId: prodRes.body.data._id as string,
    };
  }

  it('executes full PO -> Partial/Final GRN -> Issue (Auto-Reserve, Post, Reverse) -> Transfer -> Adjustment -> Blind StockCount -> Return -> Reports & Notifications', async () => {
    expect(replicaAvailable).toBe(true);
    const { companyId, token, supplierId, wh1Id, wh2Id, loc1Id, loc2Id, productId } =
      await seedWorkflowEnv();
    const auth = { Authorization: `Bearer ${token}` };

    // 1. Purchase Order (100 units)
    const poRes = await request(app)
      .post('/api/v1/purchase-orders')
      .set(auth)
      .send({
        supplierId,
        warehouseId: wh1Id,
        items: [{ productId, orderedQty: 100, unitPrice: 200, taxRate: 15 }],
      });
    expect(poRes.status).toBe(201);
    const poId = poRes.body.data._id as string;

    await request(app).post(`/api/v1/purchase-orders/${poId}/submit`).set(auth).expect(200);
    const approvePo = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/approve`)
      .set(auth)
      .expect(200);
    expect(approvePo.body.data.status).toBe('approved');

    // 2. Partial Goods Receipt (60 units) -> Inspect -> Post
    const grn1Res = await request(app)
      .post('/api/v1/goods-receipts')
      .set(auth)
      .send({
        purchaseOrderId: poId,
        supplierId,
        warehouseId: wh1Id,
        items: [{ productId, locationId: loc1Id, receivedQty: 60, unitCost: 200 }],
      });
    expect(grn1Res.status).toBe(201);
    const grn1Id = grn1Res.body.data._id as string;

    await request(app).post(`/api/v1/goods-receipts/${grn1Id}/inspect`).set(auth).send({}).expect(200);
    const postGrn1 = await request(app)
      .post(`/api/v1/goods-receipts/${grn1Id}/post`)
      .set(auth)
      .send({ idempotencyKey: 'grn1-post-key' });
    expect(postGrn1.status).toBe(201);

    let bal1 = await StockBalanceModel.findOne({ productId, warehouseId: wh1Id, locationId: loc1Id }).lean();
    expect(bal1?.onHandQty).toBe(60);
    expect(bal1?.availableQty).toBe(60);

    const poAfter1 = await request(app).get(`/api/v1/purchase-orders/${poId}`).set(auth);
    expect(poAfter1.body.data.status).toBe('partially_received');

    // Second GRN (40 units) completes PO
    const grn2Res = await request(app)
      .post('/api/v1/goods-receipts')
      .set(auth)
      .send({
        purchaseOrderId: poId,
        supplierId,
        warehouseId: wh1Id,
        items: [{ productId, locationId: loc1Id, receivedQty: 40, unitCost: 200 }],
      })
      .expect(201);
    const grn2Id = grn2Res.body.data._id as string;
    await request(app).post(`/api/v1/goods-receipts/${grn2Id}/inspect`).set(auth).send({}).expect(200);
    await request(app)
      .post(`/api/v1/goods-receipts/${grn2Id}/post`)
      .set(auth)
      .send({ idempotencyKey: 'grn2-post-key' })
      .expect(201);

    bal1 = await StockBalanceModel.findOne({ productId, warehouseId: wh1Id, locationId: loc1Id }).lean();
    expect(bal1?.onHandQty).toBe(100);

    // 3. Stock Issue (15 units) -> Auto-Reserve on Approve -> Post -> Reverse
    const issueRes = await request(app)
      .post('/api/v1/stock-issues')
      .set(auth)
      .send({
        warehouseId: wh1Id,
        reason: 'Sales order dispatch',
        recipient: 'Customer XYZ',
        items: [{ productId, locationId: loc1Id, requestedQty: 15 }],
      })
      .expect(201);
    const issueId = issueRes.body.data._id as string;

    await request(app).post(`/api/v1/stock-issues/${issueId}/submit`).set(auth).expect(200);
    await request(app).post(`/api/v1/stock-issues/${issueId}/approve`).set(auth).expect(200);

    // Reserved + Outgoing incremented automatically
    bal1 = await StockBalanceModel.findOne({ productId, warehouseId: wh1Id, locationId: loc1Id }).lean();
    expect(bal1?.reservedQty).toBe(15);
    expect(bal1?.availableQty).toBe(85);
    expect(bal1?.outgoingQty).toBe(15);

    await request(app)
      .post(`/api/v1/stock-issues/${issueId}/post`)
      .set(auth)
      .send({ idempotencyKey: 'issue1-post-key' })
      .expect(201);

    bal1 = await StockBalanceModel.findOne({ productId, warehouseId: wh1Id, locationId: loc1Id }).lean();
    expect(bal1?.onHandQty).toBe(85);
    expect(bal1?.reservedQty).toBe(0);
    expect(bal1?.outgoingQty).toBe(0);

    // Reverse posted issue restores onHandQty -> 100
    await request(app)
      .post(`/api/v1/stock-issues/${issueId}/reverse`)
      .set(auth)
      .send({ idempotencyKey: 'issue1-rev-key', reason: 'Customer cancelled dispatch' })
      .expect(200);

    bal1 = await StockBalanceModel.findOne({ productId, warehouseId: wh1Id, locationId: loc1Id }).lean();
    expect(bal1?.onHandQty).toBe(100);

    // 4. Inter-Warehouse Transfer (30 units WH1 -> WH2)
    const trfRes = await request(app)
      .post('/api/v1/stock-transfers')
      .set(auth)
      .send({
        sourceWarehouseId: wh1Id,
        destinationWarehouseId: wh2Id,
        items: [
          {
            productId,
            sourceLocationId: loc1Id,
            destinationLocationId: loc2Id,
            requestedQty: 30,
          },
        ],
      })
      .expect(201);
    const trfId = trfRes.body.data._id as string;
    const trfItemId = trfRes.body.data.items[0]._id as string;

    await request(app).post(`/api/v1/stock-transfers/${trfId}/approve`).set(auth).expect(200);
    const dispRes = await request(app)
      .post(`/api/v1/stock-transfers/${trfId}/dispatch`)
      .set(auth)
      .send({ idempotencyKey: 'trf-dispatch-key' })
      .expect(200);
    expect(dispRes.body.data.transfer.status).toBe('in_transit');

    // Verify in-transit on WH2 before receiving
    let bal2 = await StockBalanceModel.findOne({ productId, warehouseId: wh2Id, locationId: loc2Id }).lean();
    expect(bal2?.inTransitQty).toBe(30);
    expect(bal2?.onHandQty).toBe(0);

    // Partial receive (10) -> then remaining (20)
    const recPart = await request(app)
      .post(`/api/v1/stock-transfers/${trfId}/receive`)
      .set(auth)
      .send({ idempotencyKey: 'trf-rec-1', items: [{ itemId: trfItemId, receiveQty: 10 }] })
      .expect(200);
    expect(recPart.body.data.transfer.status).toBe('partially_received');

    const recFinal = await request(app)
      .post(`/api/v1/stock-transfers/${trfId}/receive`)
      .set(auth)
      .send({ idempotencyKey: 'trf-rec-2', items: [{ itemId: trfItemId, receiveQty: 20 }] })
      .expect(200);
    expect(recFinal.body.data.transfer.status).toBe('received');

    bal1 = await StockBalanceModel.findOne({ productId, warehouseId: wh1Id, locationId: loc1Id }).lean();
    bal2 = await StockBalanceModel.findOne({ productId, warehouseId: wh2Id, locationId: loc2Id }).lean();
    expect(bal1?.onHandQty).toBe(70);
    expect(bal2?.onHandQty).toBe(30);
    expect(bal2?.inTransitQty).toBe(0);

    // 5. Stock Adjustment (-5 damaged at WH1 -> WH1 becomes 65)
    const adjRes = await request(app)
      .post('/api/v1/stock-adjustments')
      .set(auth)
      .send({
        warehouseId: wh1Id,
        adjustmentType: 'damage',
        reason: 'Forklift puncture on 5 boxes',
        items: [{ productId, locationId: loc1Id, quantityDelta: -5 }],
      })
      .expect(201);
    const adjId = adjRes.body.data._id as string;

    await request(app).post(`/api/v1/stock-adjustments/${adjId}/submit`).set(auth).expect(200);
    await request(app).post(`/api/v1/stock-adjustments/${adjId}/approve`).set(auth).expect(200);
    await request(app)
      .post(`/api/v1/stock-adjustments/${adjId}/post`)
      .set(auth)
      .send({ idempotencyKey: 'adj-post-key' })
      .expect(201);

    bal1 = await StockBalanceModel.findOne({ productId, warehouseId: wh1Id, locationId: loc1Id }).lean();
    expect(bal1?.onHandQty).toBe(65);

    // 6. Blind Stock Count on WH1 (expect 65, physical 63 -> -2 reconciliation adjustment)
    const cntRes = await request(app)
      .post('/api/v1/stock-counts')
      .set(auth)
      .send({
        countType: 'cycle',
        warehouseId: wh1Id,
        blindCounting: true,
        notes: 'Cycle count Q4',
      })
      .expect(201);
    const cntId = cntRes.body.data._id as string;
    const cntItemId = cntRes.body.data.items[0]._id as string;
    // Blind count hides systemQty before submission
    expect(cntRes.body.data.items[0].systemQty).toBeUndefined();

    await request(app)
      .post(`/api/v1/stock-counts/${cntId}/counts`)
      .set(auth)
      .send({
        counts: [{ itemId: cntItemId, physicalQty: 63, varianceReason: 'Minor shrink' }],
      })
      .expect(200);
    await request(app).post(`/api/v1/stock-counts/${cntId}/submit`).set(auth).expect(200);

    const recRes = await request(app)
      .post(`/api/v1/stock-counts/${cntId}/reconcile`)
      .set(auth)
      .send({ idempotencyKey: 'cnt-reconcile-key', notes: 'Approved shrink' })
      .expect(201);
    expect(recRes.body.data.adjustment).toBeTruthy();

    bal1 = await StockBalanceModel.findOne({ productId, warehouseId: wh1Id, locationId: loc1Id }).lean();
    expect(bal1?.onHandQty).toBe(63);

    // 7. Customer Return inspection (4 units good + 2 units damaged -> only 4 restocked -> WH1 = 67)
    const retRes = await request(app)
      .post('/api/v1/returns')
      .set(auth)
      .send({
        returnType: 'customer_return',
        warehouseId: wh1Id,
        originalReference: 'SO-9910',
        reason: 'Partial customer order return',
        items: [
          { productId, locationId: loc1Id, quantity: 4 },
          { productId, locationId: loc1Id, quantity: 2 },
        ],
      })
      .expect(201);
    const retId = retRes.body.data._id as string;
    const retItem1 = retRes.body.data.items[0]._id as string;
    const retItem2 = retRes.body.data.items[1]._id as string;

    await request(app).post(`/api/v1/returns/${retId}/submit`).set(auth).expect(200);
    await request(app)
      .post(`/api/v1/returns/${retId}/inspect`)
      .set(auth)
      .send({
        items: [
          { itemId: retItem1, condition: 'good', restockApproved: true },
          { itemId: retItem2, condition: 'damaged', restockApproved: true }, // forced false internally
        ],
      })
      .expect(200);
    await request(app)
      .post(`/api/v1/returns/${retId}/decide`)
      .set(auth)
      .send({ decision: 'approved' })
      .expect(200);

    const postRet = await request(app)
      .post(`/api/v1/returns/${retId}/post`)
      .set(auth)
      .send({ idempotencyKey: 'ret-post-key' })
      .expect(201);
    expect(postRet.body.data.nonRestockedLines).toBe(1);

    bal1 = await StockBalanceModel.findOne({ productId, warehouseId: wh1Id, locationId: loc1Id }).lean();
    expect(bal1?.onHandQty).toBe(67);

    // 8. Dashboard, Reports & Export verification
    const dashRes = await request(app).get('/api/v1/dashboard/summary').set(auth);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.kpis.totalUnitsOnHand).toBe(97); // 67 in WH1 + 30 in WH2

    const repRes = await request(app).get('/api/v1/reports/valuation').set(auth);
    expect(repRes.status).toBe(200);
    expect(repRes.body.data.summary.totalOnHand).toBe(97);

    const csvRes = await request(app)
      .get('/api/v1/reports/valuation/export')
      .set(auth)
      .query({ format: 'csv' });
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('PRT-TH-100');

    // Notifications were created automatically
    const notifRes = await request(app).get('/api/v1/notifications').set(auth);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.length).toBeGreaterThan(0);

    // Ledger integrity check: sum of quantityDelta across movements equals 97
    const allMovs = await StockMovementModel.find({ companyId }).lean();
    const netUnits = allMovs.reduce((s, m) => s + m.quantityDelta, 0);
    expect(netUnits).toBe(97);

    // Concurrency-safe document numbering produces unique numbers under Promise.all
    const numbers = await Promise.all(
      Array.from({ length: 10 }, () => nextDocumentNumber(companyId, 'purchase_order'))
    );
    expect(new Set(numbers).size).toBe(10);
  }, 60000);
});
