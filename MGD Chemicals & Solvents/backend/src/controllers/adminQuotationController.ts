import { Request, Response } from 'express';
import { z } from 'zod';
import { Quotation } from '../models/Quotation';
import { Customer } from '../models/Customer';
import { ContactMessage } from '../models/ContactMessage';
import { AppError, asyncHandler } from '../utils/errors';
import { escapeRegex } from '../utils/sanitize';
import { updateQuotationStatusSchema } from '../validators/schemas';
import { recordAuditLog } from '../services/auditService';

export const adminListQuotations = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10)));
  const search = String(req.query.search || '').trim();
  const status = String(req.query.status || '').trim();
  const dateFrom = String(req.query.dateFrom || '').trim();
  const dateTo = String(req.query.dateTo || '').trim();

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;

  if (dateFrom || dateTo) {
    const dateFilter: Record<string, Date> = {};
    if (dateFrom) dateFilter.$gte = new Date(dateFrom);
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }
    filter.createdAt = dateFilter;
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { quotationNumber: safeRegex },
      { 'customerSnapshot.fullName': safeRegex },
      { 'customerSnapshot.phone': safeRegex },
      { 'customerSnapshot.companyName': safeRegex },
    ];
  }

  const [quotations, total] = await Promise.all([
    Quotation.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Quotation.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: quotations,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

export const adminGetQuotation = asyncHandler(async (req: Request, res: Response) => {
  const quotation = await Quotation.findById(req.params.id).populate('customer').lean();
  if (!quotation) {
    throw new AppError('طلب عرض السعر غير موجود.', 404, 'QUOTATION_NOT_FOUND');
  }
  res.json({ success: true, data: quotation });
});

export const adminUpdateQuotationStatus = asyncHandler(async (req: Request, res: Response) => {
  const parsed = updateQuotationStatusSchema.parse(req.body);
  const quotation = await Quotation.findById(req.params.id);
  if (!quotation) {
    throw new AppError('طلب عرض السعر غير موجود.', 404, 'QUOTATION_NOT_FOUND');
  }

  quotation.status = parsed.status;
  if (parsed.internalNotes !== undefined) {
    quotation.internalNotes = parsed.internalNotes;
  }
  quotation.statusHistory.push({
    status: parsed.status,
    note: parsed.note || '',
    changedBy: req.admin?.userId as unknown as undefined,
    changedByName: req.admin?.name || 'Admin',
    changedAt: new Date(),
  });

  await quotation.save();

  await recordAuditLog({
    req,
    action: 'UPDATE_QUOTATION_STATUS',
    entityType: 'Quotation',
    entityId: String(quotation._id),
    details: `تغيير حالة الطلب ${quotation.quotationNumber} إلى ${parsed.status}`,
  });

  res.json({ success: true, data: quotation });
});

export const adminExportQuotationsCsv = asyncHandler(async (_req: Request, res: Response) => {
  const quotations = await Quotation.find().sort({ createdAt: -1 }).lean();
  const header = ['رقم الطلب', 'الحالة', 'العميل', 'الهاتف', 'الشركة', 'عدد الأصناف', 'التاريخ'].join(',');
  const rows = quotations.map((q) =>
    [
      q.quotationNumber,
      q.status,
      `"${(q.customerSnapshot.fullName || '').replace(/"/g, '""')}"`,
      `"${q.customerSnapshot.phone || ''}"`,
      `"${(q.customerSnapshot.companyName || '').replace(/"/g, '""')}"`,
      q.items.length,
      new Date(q.createdAt).toISOString(),
    ].join(',')
  );
  const csv = '\uFEFF' + [header, ...rows].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="mgd-quotations.csv"');
  res.send(csv);
});

// Customers
export const adminListCustomers = asyncHandler(async (req: Request, res: Response) => {
  const search = String(req.query.search || '').trim();
  const filter: Record<string, unknown> = {};
  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ fullName: safeRegex }, { phone: safeRegex }, { companyName: safeRegex }];
  }
  const customers = await Customer.find(filter).sort({ lastQuotationAt: -1, createdAt: -1 }).lean();
  res.json({ success: true, data: customers });
});

export const adminGetCustomerDetail = asyncHandler(async (req: Request, res: Response) => {
  const customer = await Customer.findById(req.params.id).lean();
  if (!customer) {
    throw new AppError('العميل غير موجود.', 404, 'CUSTOMER_NOT_FOUND');
  }
  const quotations = await Quotation.find({ customer: customer._id }).sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: { customer, quotations } });
});

export const adminUpdateCustomerNotes = asyncHandler(async (req: Request, res: Response) => {
  const { internalNotes } = z.object({ internalNotes: z.string().max(2000) }).parse(req.body);
  const updated = await Customer.findByIdAndUpdate(
    req.params.id,
    { $set: { internalNotes } },
    { new: true }
  );
  if (!updated) {
    throw new AppError('العميل غير موجود.', 404, 'CUSTOMER_NOT_FOUND');
  }
  res.json({ success: true, data: updated });
});

// Contact Messages
export const adminListContactMessages = asyncHandler(async (_req: Request, res: Response) => {
  const messages = await ContactMessage.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: messages });
});

export const adminMarkMessageRead = asyncHandler(async (req: Request, res: Response) => {
  const updated = await ContactMessage.findByIdAndUpdate(
    req.params.id,
    { $set: { isRead: true } },
    { new: true }
  );
  if (!updated) {
    throw new AppError('الرسالة غير موجودة.', 404, 'MESSAGE_NOT_FOUND');
  }
  res.json({ success: true, data: updated });
});
