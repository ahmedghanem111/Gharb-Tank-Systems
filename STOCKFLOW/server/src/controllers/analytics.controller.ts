import type { Request, Response } from 'express';
import {
  assertWarehouseAccess,
  getAllowedWarehouseIds,
  resolveScopedCompanyId,
} from '../middleware/auth.js';
import { buildAuditActor, recordAuditEvent } from '../services/audit.service.js';
import * as dashboardService from '../services/dashboard.service.js';
import * as reportsService from '../services/reports.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const dashboardSummary = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));

  const data = await dashboardService.getDashboardSummary(
    companyId,
    getAllowedWarehouseIds(req),
    {
      warehouseId: req.query.warehouseId ? String(req.query.warehouseId) : undefined,
      categoryId: req.query.categoryId ? String(req.query.categoryId) : undefined,
      dateFrom: req.query.dateFrom ? String(req.query.dateFrom) : undefined,
      dateTo: req.query.dateTo ? String(req.query.dateTo) : undefined,
    }
  );
  res.json({ success: true, data });
});

export const runReport = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));

  const reportType = String(req.params.type) as reportsService.ReportType;
  const data = await reportsService.generateReport(
    companyId,
    reportType,
    req.query as Record<string, unknown>,
    getAllowedWarehouseIds(req)
  );
  res.json({ success: true, data });
});

export const exportReport = asyncHandler(async (req: Request, res: Response) => {
  const companyId = resolveScopedCompanyId(
    req,
    req.query.companyId ? String(req.query.companyId) : undefined
  );
  if (req.query.warehouseId) assertWarehouseAccess(req, String(req.query.warehouseId));

  const reportType = String(req.params.type) as reportsService.ReportType;
  const format = req.query.format === 'excel' ? 'excel' : 'csv';
  const lang = req.query.lang === 'ar' ? 'ar' : 'en';

  const file = await reportsService.exportReportFile(
    companyId,
    reportType,
    format,
    req.query as Record<string, unknown>,
    getAllowedWarehouseIds(req),
    lang
  );

  await recordAuditEvent({
    companyId,
    actor: buildAuditActor(req.context),
    action: 'EXPORT_REPORT',
    module: 'Reports',
    recordLabel: `${reportType} (${format})`,
    outcome: 'success',
  });

  res.setHeader('Content-Type', file.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
  res.send(file.body);
});
