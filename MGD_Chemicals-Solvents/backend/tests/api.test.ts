import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createApp } from '../src/app';
import { AdminUser } from '../src/models/AdminUser';
import { Category } from '../src/models/Category';
import { Product } from '../src/models/Product';
import { Quotation } from '../src/models/Quotation';
import { WebsiteSettings } from '../src/models/WebsiteSettings';
import {
  buildWhatsAppUrl,
  formatWhatsAppQuotationMessage,
} from '../src/utils/quotationHelper';

const app = createApp();
const TEST_DB_URI = 'mongodb://localhost:27017/mgd_chemicals_test';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([
    AdminUser.deleteMany({}),
    Category.deleteMany({}),
    Product.deleteMany({}),
    Quotation.deleteMany({}),
    WebsiteSettings.deleteMany({}),
  ]);
});

describe('WhatsApp Quotation Helper', () => {
  it('formats Arabic quotation message with all selected products and encodes URL', () => {
    const msg = formatWhatsAppQuotationMessage({
      quotationNumber: 'MGD-QUO-2026-00001',
      customer: {
        fullName: 'أحمد محمد',
        phone: '01000000000',
        companyName: 'شركة المثال',
      },
      items: [
        {
          nameAr: 'مذيب صناعي',
          sku: 'MGD-SOL-001',
          quantity: 5,
          packagingOption: 'جركن 20 لتر',
          unit: 'جركن',
        },
      ],
      generalNotes: 'يرجى تأكيد التوافر',
    });

    expect(msg).toContain('MGD-QUO-2026-00001');
    expect(msg).toContain('أحمد محمد');
    expect(msg).toContain('MGD-SOL-001');
    expect(msg).toContain('جركن 20 لتر');

    const url = buildWhatsAppUrl('+20 100 123 4567', msg);
    expect(url.startsWith('https://wa.me/201001234567?text=')).toBe(true);
    expect(decodeURIComponent(url.split('?text=')[1])).toContain('مذيب صناعي');
  });
});

describe('Public & Admin API Integration', () => {
  it('allows public product search, quotation submission, and blocks unauthorized admin access', async () => {
    await WebsiteSettings.create({
      key: 'main',
      whatsappNumber: '201099999999',
    });

    const cat = await Category.create({
      nameAr: 'المذيبات',
      nameEn: 'Solvents',
      slug: 'solvents',
      displayOrder: 1,
      isActive: true,
    });

    const prod = await Product.create({
      nameAr: 'أسيتون صناعي',
      nameEn: 'Industrial Acetone',
      slug: 'industrial-acetone',
      sku: 'MGD-SOL-101',
      descriptionAr: 'مذيب صناعي نقي للاستخدامات الصناعية',
      category: cat._id,
      unit: 'جركن 20 لتر',
      minimumOrderQuantity: 2,
      packagingOptions: [{ labelAr: 'جركن 20 لتر', unit: 'جركن', minOrderQty: 2 }],
      isActive: true,
    });

    // 1. Search in Arabic & English
    const arRes = await request(app).get('/api/public/products?search=أسيتون');
    expect(arRes.status).toBe(200);
    expect(arRes.body.data).toHaveLength(1);

    const enRes = await request(app).get('/api/public/products?search=Acetone');
    expect(enRes.status).toBe(200);
    expect(enRes.body.data).toHaveLength(1);

    // 2. Reject empty quotation
    const emptyQuote = await request(app)
      .post('/api/public/quotations')
      .send({ customer: { fullName: 'عميل', phone: '01000000000' }, items: [] });
    expect(emptyQuote.status).toBe(400);

    // 3. Reject below MOQ
    const lowQtyQuote = await request(app)
      .post('/api/public/quotations')
      .send({
        customer: { fullName: 'عميل', phone: '01000000000' },
        items: [{ productId: String(prod._id), packagingOption: 'جركن 20 لتر', unit: 'جركن', quantity: 1 }],
      });
    expect(lowQtyQuote.status).toBe(400);

    // 4. Valid quotation submission
    const validQuote = await request(app)
      .post('/api/public/quotations')
      .send({
        customer: { fullName: 'خالد علي', phone: '01012345678', companyName: 'مصنع النور' },
        items: [{ productId: String(prod._id), packagingOption: 'جركن 20 لتر', unit: 'جركن', quantity: 5 }],
      });
    expect(validQuote.status).toBe(201);
    expect(validQuote.body.data.quotationNumber).toMatch(/^MGD-QUO-\d{4}-00001$/);
    expect(validQuote.body.data.whatsappUrl).toContain('https://wa.me/201099999999?text=');

    // 5. Unauthorized admin access blocked
    const unauth = await request(app).get('/api/admin/quotations');
    expect(unauth.status).toBe(401);

    // 6. Admin login, view quotation, and RBAC check
    const passwordHash = await bcrypt.hash('TestPass123!', 10);
    await AdminUser.create({
      name: 'Sales Mgr',
      email: 'sales@mgd.test',
      passwordHash,
      role: 'sales_manager',
      isActive: true,
    });

    const loginRes = await request(app)
      .post('/api/admin/auth/login')
      .send({ email: 'sales@mgd.test', password: 'TestPass123!' });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token;

    // Sales manager can view quotations
    const quotesList = await request(app)
      .get('/api/admin/quotations')
      .set('Authorization', `Bearer ${token}`);
    expect(quotesList.status).toBe(200);
    expect(quotesList.body.data).toHaveLength(1);

    // Sales manager CANNOT access admin-only settings (RBAC)
    const forbiddenSettings = await request(app)
      .get('/api/admin/settings')
      .set('Authorization', `Bearer ${token}`);
    expect(forbiddenSettings.status).toBe(403);
  });
});
