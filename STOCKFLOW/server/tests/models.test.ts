import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  AuditLogModel,
  BrandModel,
  CategoryModel,
  CompanyModel,
  ProductModel,
  StockBalanceModel,
  StockMovementModel,
  SupplierModel,
  WarehouseLocationModel,
  WarehouseModel,
} from '../src/models/index.js';
import { clearTestCollections, setupTestDatabase, teardownTestDatabase } from './setup.js';

describe('Mongoose Models, Validation, Indexes & Immutability', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestCollections();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  async function createBaseFixtures() {
    const company = await CompanyModel.create({
      code: 'COMP-01',
      name: 'Test Industrial Co.',
      nameAr: 'شركة الاختبار الصناعية',
    });
    const category = await CategoryModel.create({
      companyId: company._id,
      code: 'CAT-01',
      name: 'Valves',
      nameAr: 'صمامات',
    });
    const brand = await BrandModel.create({
      companyId: company._id,
      code: 'BRD-01',
      name: 'Danfoss',
      nameAr: 'دانفوس',
      country: 'Denmark',
    });
    const supplier = await SupplierModel.create({
      companyId: company._id,
      code: 'SUP-01',
      name: 'Gulf Supply',
      nameAr: 'توريدات الخليج',
      contactPerson: 'Ali',
      phone: '+966500000000',
      email: 'ali@gulfsupply.test',
      address: 'Riyadh',
    });
    const warehouse = await WarehouseModel.create({
      companyId: company._id,
      code: 'WH-01',
      name: 'Central Hub',
      nameAr: 'المركز الرئيسي',
      branchName: 'Central',
      address: 'Riyadh',
      managerName: 'Faisal',
      phone: '+966500000001',
      email: 'wh@test.io',
      capacityUnits: 5000,
    });
    const zone = await WarehouseLocationModel.create({
      companyId: company._id,
      warehouseId: warehouse._id,
      level: 'zone',
      code: 'Z-A',
      fullPath: 'Z-A',
      name: 'Zone A',
      locationType: 'picking',
      capacityUnits: 1000,
    });
    const product = await ProductModel.create({
      companyId: company._id,
      name: 'Ball Valve DN50',
      nameAr: 'صمام كرة',
      sku: 'VLV-DN50',
      barcode: '123456789012',
      categoryId: category._id,
      brandId: brand._id,
      baseUnit: 'Piece',
      baseUnitAr: 'قطعة',
      purchasePrice: 100,
      sellingPrice: 150,
      preferredSupplierId: supplier._id,
    });

    return { company, category, brand, supplier, warehouse, zone, product };
  }

  it('rejects missing required fields via schema validation', async () => {
    await expect(ProductModel.create({ name: 'Incomplete' })).rejects.toThrow(
      mongoose.Error.ValidationError
    );
  });

  it('enforces unique SKU per company while allowing same SKU in a second company', async () => {
    const { company, category, brand, supplier } = await createBaseFixtures();

    await expect(
      ProductModel.create({
        companyId: company._id,
        name: 'Duplicate SKU Valve',
        nameAr: 'مكرر',
        sku: 'VLV-DN50',
        barcode: '999999999999',
        categoryId: category._id,
        brandId: brand._id,
        baseUnit: 'Piece',
        baseUnitAr: 'قطعة',
        purchasePrice: 50,
        sellingPrice: 80,
        preferredSupplierId: supplier._id,
      })
    ).rejects.toMatchObject({ code: 11000 });

    const company2 = await CompanyModel.create({
      code: 'COMP-02',
      name: 'Second Co.',
      nameAr: 'الشركة الثانية',
    });
    const allowedInOtherCompany = await ProductModel.create({
      companyId: company2._id,
      name: 'Same SKU Different Company',
      nameAr: 'نفس الرمز لشركة أخرى',
      sku: 'VLV-DN50',
      barcode: '888888888888',
      categoryId: category._id,
      brandId: brand._id,
      baseUnit: 'Piece',
      baseUnitAr: 'قطعة',
      purchasePrice: 50,
      sellingPrice: 80,
      preferredSupplierId: supplier._id,
    });
    expect(allowedInOtherCompany.sku).toBe('VLV-DN50');
  });

  it('enforces unique warehouse code per company and unique location code per warehouse', async () => {
    const { company, warehouse } = await createBaseFixtures();

    await expect(
      WarehouseModel.create({
        companyId: company._id,
        code: 'WH-01',
        name: 'Dup Hub',
        nameAr: 'مكرر',
        branchName: 'Central',
        address: 'Riyadh',
        managerName: 'Test',
        phone: '123456',
        email: 'dup@test.io',
        capacityUnits: 100,
      })
    ).rejects.toMatchObject({ code: 11000 });

    await expect(
      WarehouseLocationModel.create({
        companyId: company._id,
        warehouseId: warehouse._id,
        level: 'zone',
        code: 'Z-A',
        fullPath: 'Z-A-2',
        name: 'Dup Zone',
        locationType: 'picking',
        capacityUnits: 500,
      })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('syncs StockBalance availableQty and enforces compound (productId, warehouseId, locationId) uniqueness', async () => {
    const { company, warehouse, zone, product } = await createBaseFixtures();

    const balance = await StockBalanceModel.create({
      companyId: company._id,
      productId: product._id,
      warehouseId: warehouse._id,
      locationId: zone._id,
      onHandQty: 40,
      reservedQty: 12,
      unitCost: 100,
    });
    expect(balance.availableQty).toBe(28);

    await expect(
      StockBalanceModel.create({
        companyId: company._id,
        productId: product._id,
        warehouseId: warehouse._id,
        locationId: zone._id,
        onHandQty: 5,
        reservedQty: 0,
        unitCost: 100,
      })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('enforces StockMovement idempotencyKey uniqueness and blocks silent edits/deletes on StockMovement and AuditLog', async () => {
    const { company, warehouse, zone, product } = await createBaseFixtures();

    const movement = await StockMovementModel.create({
      companyId: company._id,
      referenceNumber: 'GRN-001',
      idempotencyKey: 'idem-grn-001',
      type: 'goods_receipt',
      productId: product._id,
      warehouseId: warehouse._id,
      locationId: zone._id,
      quantityDelta: 25,
      balanceAfter: 25,
      unitCost: 100,
      performedBy: 'Tester',
    });

    await expect(
      StockMovementModel.create({
        companyId: company._id,
        referenceNumber: 'GRN-001',
        idempotencyKey: 'idem-grn-001',
        type: 'goods_receipt',
        productId: product._id,
        warehouseId: warehouse._id,
        locationId: zone._id,
        quantityDelta: 25,
        balanceAfter: 50,
        unitCost: 100,
        performedBy: 'Tester',
      })
    ).rejects.toMatchObject({ code: 11000 });

    await expect(
      StockMovementModel.updateOne({ _id: movement._id }, { $set: { quantityDelta: 999 } })
    ).rejects.toThrow(/immutable/i);

    await expect(StockMovementModel.deleteOne({ _id: movement._id })).rejects.toThrow(
      /immutable/i
    );

    const audit = await AuditLogModel.create({
      companyId: company._id,
      userName: 'Tester',
      action: 'CREATE_PRODUCT',
      module: 'Products',
      recordLabel: 'VLV-DN50',
    });

    await expect(
      AuditLogModel.updateOne({ _id: audit._id }, { $set: { outcome: 'failed' } })
    ).rejects.toThrow(/append-only/i);
  });
});
