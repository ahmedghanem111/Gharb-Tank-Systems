import { Request, Response } from 'express';
import { Product } from '../models/Product';
import { Category } from '../models/Category';
import { Quotation } from '../models/Quotation';
import { AuditLog } from '../models/AuditLog';
import { asyncHandler } from '../utils/errors';

export const getDashboardOverview = asyncHandler(async (_req: Request, res: Response) => {
  const [
    totalProducts,
    activeProducts,
    inactiveProducts,
    totalCategories,
    totalQuotations,
    newQuotations,
    pendingQuotations,
    processedQuotations,
    recentQuotations,
    mostRequestedProducts,
  ] = await Promise.all([
    Product.countDocuments(),
    Product.countDocuments({ isActive: true }),
    Product.countDocuments({ isActive: false }),
    Category.countDocuments(),
    Quotation.countDocuments(),
    Quotation.countDocuments({ status: 'new' }),
    Quotation.countDocuments({ status: { $in: ['awaiting_whatsapp', 'under_review'] } }),
    Quotation.countDocuments({ status: { $in: ['quotation_sent', 'approved', 'completed'] } }),
    Quotation.find().sort({ createdAt: -1 }).limit(8).lean(),
    Quotation.aggregate([
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          nameAr: { $first: '$items.productSnapshot.nameAr' },
          sku: { $first: '$items.productSnapshot.sku' },
          requestCount: { $sum: 1 },
          totalQuantity: { $sum: '$items.quantity' },
        },
      },
      { $sort: { requestCount: -1 } },
      { $limit: 5 },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      stats: {
        totalProducts,
        activeProducts,
        inactiveProducts,
        totalCategories,
        totalQuotations,
        newQuotations,
        pendingQuotations,
        processedQuotations,
      },
      recentQuotations,
      mostRequestedProducts,
    },
  });
});

export const getAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '25'), 10)));

  const [logs, total] = await Promise.all([
    AuditLog.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(),
  ]);

  res.json({
    success: true,
    data: logs,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});
