import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { BranchModel } from '../models/Branch.model.js';
import { BrandModel } from '../models/Brand.model.js';
import { CategoryModel } from '../models/Category.model.js';
import { CompanyModel } from '../models/Company.model.js';
import { ProductModel } from '../models/Product.model.js';
import { SupplierModel } from '../models/Supplier.model.js';
import { UnitModel } from '../models/Unit.model.js';
import { UserModel } from '../models/User.model.js';
import { WarehouseModel } from '../models/Warehouse.model.js';
import { WarehouseLocationModel } from '../models/WarehouseLocation.model.js';
import { bootstrapInitialAdmin } from '../services/auth.service.js';

async function runSeed() {
  await mongoose.connect(env.MONGODB_URI);

  const [companyCount, userCount] = await Promise.all([
    CompanyModel.countDocuments(),
    UserModel.countDocuments(),
  ]);

  if (companyCount > 0 || userCount > 0) {
    console.log(
      '[seed:dev] Existing data detected (companies:',
      companyCount,
      ', users:',
      userCount,
      '). Non-destructive guard active — nothing modified.'
    );
    await mongoose.disconnect();
    return;
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@stockflow.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'StockFlow#2026!';

  const bootstrapResult = await bootstrapInitialAdmin({
    companyCode: 'SFHQ',
    companyName: 'STOCKFLOW Enterprise Logistics',
    companyNameAr: 'ستوك فلو للخدمات اللوجستية',
    fullName: 'Tariq Al-Mansour',
    fullNameAr: 'طارق المنصور',
    email: adminEmail,
    password: adminPassword,
  });

  const companyId = String(bootstrapResult.company._id);

  const branch = await BranchModel.create({
    companyId,
    code: 'BR-RUH',
    name: 'Riyadh Central Branch',
    nameAr: 'فرع الرياض الرئيسي',
    city: 'Riyadh',
    address: 'Industrial District Zone 2',
    managerName: 'Khalid Al-Harbi',
    status: 'active',
  });

  const unit = await UnitModel.create({
    companyId,
    code: 'PCS',
    name: 'Piece',
    nameAr: 'قطعة',
    abbreviation: 'pcs',
    allowDecimal: false,
    status: 'active',
  });

  const warehouse = await WarehouseModel.create({
    companyId,
    branchId: branch._id,
    code: 'WH-RUH-01',
    name: 'Riyadh Fulfillment Center',
    nameAr: 'مركز توزيع الرياض',
    branchName: branch.name,
    address: 'Logistics Park Gate 4, Riyadh',
    managerName: 'Tariq Al-Mansour',
    phone: '+966-11-555-0101',
    email: 'wh-ruh@stockflow.local',
    status: 'active',
    capacityUnits: 25000,
  });

  const zone = await WarehouseLocationModel.create({
    companyId,
    warehouseId: warehouse._id,
    level: 'zone',
    code: 'Z-A',
    name: 'Zone A - High Velocity',
    fullPath: 'Z-A',
    locationType: 'picking',
    capacityUnits: 10000,
    status: 'active',
  });

  const rack = await WarehouseLocationModel.create({
    companyId,
    warehouseId: warehouse._id,
    parentId: zone._id,
    level: 'rack',
    code: 'R01',
    name: 'Rack 01',
    fullPath: 'Z-A / R01',
    locationType: 'picking',
    capacityUnits: 2500,
    status: 'active',
  });

  const category = await CategoryModel.create({
    companyId,
    code: 'CAT-ELC',
    name: 'Industrial Electronics',
    nameAr: 'الإلكترونيات الصناعية',
    status: 'active',
  });

  const brand = await BrandModel.create({
    companyId,
    code: 'BRD-SF',
    name: 'ApexTech',
    nameAr: 'أبيكس تك',
    country: 'Germany',
    status: 'active',
  });

  const supplier = await SupplierModel.create({
    companyId,
    code: 'SUP-001',
    name: 'Gulf Precision Components Co.',
    nameAr: 'شركة الخليج للمكونات الدقيقة',
    contactPerson: 'Sami Al-Qahtani',
    phone: '+966-11-555-0299',
    email: 'orders@gulfprecision.example',
    address: 'Dammam Industrial City II',
    leadTimeDays: 5,
    onTimeRate: 97,
    status: 'active',
  });

  await ProductModel.create({
    companyId,
    name: 'Barcode Handheld Terminal ZX-400',
    nameAr: 'جهاز قارئ باركود محمول ZX-400',
    sku: 'SKU-ZX400',
    barcode: '6281000400011',
    categoryId: category._id,
    brandId: brand._id,
    unitId: unit._id,
    baseUnit: 'Piece',
    baseUnitAr: 'قطعة',
    purchasePrice: 320,
    sellingPrice: 460,
    minStockLevel: 10,
    maxStockLevel: 200,
    reorderPoint: 20,
    preferredSupplierId: supplier._id,
    status: 'active',
    trackingType: 'none',
  });

  console.log('[seed:dev] Seeded initial development environment safely.');
  console.log('[seed:dev] Company ID:', companyId, '| Admin:', adminEmail);
  console.log('[seed:dev] Rack Location:', rack.fullPath);
  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error('[seed:dev] Failed:', err);
  process.exit(1);
});
