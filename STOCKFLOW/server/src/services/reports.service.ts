import mongoose from 'mongoose';
import { BatchModel } from '../models/Batch.model.js';
import { PurchaseOrderModel } from '../models/PurchaseOrder.model.js';
import { ReturnModel } from '../models/Return.model.js';
import { SerialNumberModel } from '../models/SerialNumber.model.js';
import { StockAdjustmentModel } from '../models/StockAdjustment.model.js';
import { StockBalanceModel } from '../models/StockBalance.model.js';
import { StockCountModel } from '../models/StockCount.model.js';
import { StockMovementModel } from '../models/StockMovement.model.js';
import { StockTransferModel } from '../models/StockTransfer.model.js';
import { BadRequestError } from '../utils/AppError.js';

export type ReportType =
  | 'inventory-summary'
  | 'valuation'
  | 'low-stock'
  | 'out-of-stock'
  | 'reserved-stock'
  | 'incoming-outgoing'
  | 'stock-movements'
  | 'batches-expiry'
  | 'serials'
  | 'purchase-orders'
  | 'transfers'
  | 'adjustments'
  | 'stock-counts'
  | 'returns';

export interface ReportResult {
  reportType: ReportType;
  columns: { key: string; label: string; labelAr: string }[];
  rows: Record<string, unknown>[];
  summary: Record<string, unknown>;
}

export async function generateReport(
  companyId: string,
  reportType: ReportType,
  query: Record<string, unknown>,
  allowedWarehouseIds: string[] | null
): Promise<ReportResult> {
  const companyOid = new mongoose.Types.ObjectId(companyId);
  const warehouseFilter: Record<string, unknown> = { companyId };
  if (query.warehouseId) {
    warehouseFilter.warehouseId = query.warehouseId;
  } else if (allowedWarehouseIds !== null) {
    warehouseFilter.warehouseId = { $in: allowedWarehouseIds };
  }

  const dateFilter: Record<string, unknown> = {};
  if (query.dateFrom) dateFilter.$gte = new Date(String(query.dateFrom));
  if (query.dateTo) dateFilter.$lte = new Date(String(query.dateTo));

  switch (reportType) {
    case 'inventory-summary':
    case 'valuation':
    case 'low-stock':
    case 'out-of-stock':
    case 'reserved-stock':
    case 'incoming-outgoing': {
      const balQuery: Record<string, unknown> = { ...warehouseFilter };
      if (reportType === 'reserved-stock') balQuery.reservedQty = { $gt: 0 };
      if (reportType === 'incoming-outgoing') {
        balQuery.$or = [
          { incomingQty: { $gt: 0 } },
          { outgoingQty: { $gt: 0 } },
          { inTransitQty: { $gt: 0 } },
        ];
      }

      const balances = await StockBalanceModel.find(balQuery)
        .populate('productId', 'sku name nameAr baseUnit reorderPoint minStockLevel status')
        .populate('warehouseId', 'code name nameAr')
        .populate('locationId', 'code fullPath')
        .lean();

      let rows = balances.map((b) => {
        const prod = b.productId as unknown as {
          sku?: string;
          name?: string;
          nameAr?: string;
          reorderPoint?: number;
        } | null;
        const wh = b.warehouseId as unknown as { code?: string; name?: string; nameAr?: string } | null;
        const loc = b.locationId as unknown as { code?: string; fullPath?: string } | null;
        const totalValue = Math.round(b.onHandQty * b.unitCost * 100) / 100;
        return {
          sku: prod?.sku ?? '',
          productName: prod?.name ?? '',
          productNameAr: prod?.nameAr ?? '',
          warehouseCode: wh?.code ?? '',
          warehouseName: wh?.name ?? '',
          locationCode: loc?.fullPath ?? loc?.code ?? '',
          onHandQty: b.onHandQty,
          reservedQty: b.reservedQty,
          availableQty: b.availableQty,
          incomingQty: b.incomingQty,
          outgoingQty: b.outgoingQty,
          inTransitQty: b.inTransitQty,
          unitCost: b.unitCost,
          totalValue,
          reorderPoint: prod?.reorderPoint ?? 0,
        };
      });

      if (reportType === 'low-stock') {
        rows = rows.filter((r) => r.availableQty > 0 && r.availableQty <= r.reorderPoint);
      } else if (reportType === 'out-of-stock') {
        rows = rows.filter((r) => r.availableQty <= 0);
      }

      const totalValue = Math.round(rows.reduce((s, r) => s + r.totalValue, 0) * 100) / 100;
      const totalOnHand = rows.reduce((s, r) => s + r.onHandQty, 0);

      return {
        reportType,
        columns: [
          { key: 'sku', label: 'SKU', labelAr: 'رمز المنتج' },
          { key: 'productName', label: 'Product', labelAr: 'المنتج' },
          { key: 'warehouseCode', label: 'Warehouse', labelAr: 'المستودع' },
          { key: 'locationCode', label: 'Location', labelAr: 'الموقع' },
          { key: 'onHandQty', label: 'On Hand', labelAr: 'الرصيد الفعلي' },
          { key: 'reservedQty', label: 'Reserved', labelAr: 'المحجوز' },
          { key: 'availableQty', label: 'Available', labelAr: 'المتاح' },
          { key: 'incomingQty', label: 'Incoming', labelAr: 'الوارد المتوقع' },
          { key: 'outgoingQty', label: 'Outgoing', labelAr: 'الصادر المجدول' },
          { key: 'inTransitQty', label: 'In Transit', labelAr: 'قيد النقل' },
          { key: 'unitCost', label: 'Unit Cost', labelAr: 'تكلفة الوحدة' },
          { key: 'totalValue', label: 'Total Value', labelAr: 'إجمالي القيمة' },
        ],
        rows,
        summary: { rowCount: rows.length, totalOnHand, totalValue },
      };
    }

    case 'stock-movements': {
      const mFilter: Record<string, unknown> = { companyId: companyOid };
      if (query.warehouseId) mFilter.warehouseId = query.warehouseId;
      else if (allowedWarehouseIds !== null) mFilter.warehouseId = { $in: allowedWarehouseIds };
      if (query.productId) mFilter.productId = query.productId;
      if (query.type) mFilter.type = query.type;
      if (Object.keys(dateFilter).length) mFilter.postedAt = dateFilter;

      const movements = await StockMovementModel.find(mFilter)
        .populate('productId', 'sku name nameAr')
        .populate('warehouseId', 'code name')
        .populate('locationId', 'code fullPath')
        .sort({ postedAt: -1 })
        .limit(500)
        .lean();

      const rows = movements.map((m) => {
        const prod = m.productId as unknown as { sku?: string; name?: string } | null;
        const wh = m.warehouseId as unknown as { code?: string; name?: string } | null;
        return {
          referenceNumber: m.referenceNumber,
          type: m.type,
          direction: m.direction,
          sku: prod?.sku ?? '',
          productName: prod?.name ?? '',
          warehouseCode: wh?.code ?? '',
          quantityDelta: m.quantityDelta,
          balanceBefore: m.balanceBefore,
          balanceAfter: m.balanceAfter,
          unitCost: m.unitCost,
          postedAt: m.postedAt.toISOString(),
        };
      });

      return {
        reportType,
        columns: [
          { key: 'referenceNumber', label: 'Reference #', labelAr: 'رقم المرجع' },
          { key: 'type', label: 'Type', labelAr: 'النوع' },
          { key: 'direction', label: 'Direction', labelAr: 'الاتجاه' },
          { key: 'sku', label: 'SKU', labelAr: 'رمز المنتج' },
          { key: 'productName', label: 'Product', labelAr: 'المنتج' },
          { key: 'warehouseCode', label: 'Warehouse', labelAr: 'المستودع' },
          { key: 'quantityDelta', label: 'Qty Delta', labelAr: 'تغير الكمية' },
          { key: 'balanceBefore', label: 'Before', labelAr: 'قبل' },
          { key: 'balanceAfter', label: 'After', labelAr: 'بعد' },
          { key: 'postedAt', label: 'Posted At', labelAr: 'تاريخ الترحيل' },
        ],
        rows,
        summary: { rowCount: rows.length },
      };
    }

    case 'batches-expiry': {
      const batches = await BatchModel.find(warehouseFilter)
        .populate('productId', 'sku name nameAr')
        .populate('warehouseId', 'code name')
        .sort({ expiryDate: 1 })
        .limit(500)
        .lean();

      const rows = batches.map((b) => {
        const prod = b.productId as unknown as { sku?: string; name?: string } | null;
        const wh = b.warehouseId as unknown as { code?: string } | null;
        return {
          batchNumber: b.batchNumber,
          sku: prod?.sku ?? '',
          productName: prod?.name ?? '',
          warehouseCode: wh?.code ?? '',
          quantity: b.quantity,
          reservedQty: b.reservedQty,
          status: b.status,
          expiryDate: b.expiryDate ? b.expiryDate.toISOString().slice(0, 10) : '',
        };
      });

      return {
        reportType,
        columns: [
          { key: 'batchNumber', label: 'Batch #', labelAr: 'رقم التشغيلة' },
          { key: 'sku', label: 'SKU', labelAr: 'رمز المنتج' },
          { key: 'productName', label: 'Product', labelAr: 'المنتج' },
          { key: 'warehouseCode', label: 'Warehouse', labelAr: 'المستودع' },
          { key: 'quantity', label: 'Quantity', labelAr: 'الكمية' },
          { key: 'reservedQty', label: 'Reserved', labelAr: 'المحجوز' },
          { key: 'status', label: 'Status', labelAr: 'الحالة' },
          { key: 'expiryDate', label: 'Expiry Date', labelAr: 'تاريخ الانتهاء' },
        ],
        rows,
        summary: { rowCount: rows.length },
      };
    }

    case 'serials': {
      const serials = await SerialNumberModel.find(warehouseFilter)
        .populate('productId', 'sku name')
        .populate('warehouseId', 'code')
        .limit(500)
        .lean();
      const rows = serials.map((s) => ({
        serialNumber: s.serialNumber,
        sku: (s.productId as unknown as { sku?: string })?.sku ?? '',
        productName: (s.productId as unknown as { name?: string })?.name ?? '',
        warehouseCode: (s.warehouseId as unknown as { code?: string })?.code ?? '',
        status: s.status,
      }));
      return {
        reportType,
        columns: [
          { key: 'serialNumber', label: 'Serial #', labelAr: 'الرقم التسلسلي' },
          { key: 'sku', label: 'SKU', labelAr: 'رمز المنتج' },
          { key: 'productName', label: 'Product', labelAr: 'المنتج' },
          { key: 'warehouseCode', label: 'Warehouse', labelAr: 'المستودع' },
          { key: 'status', label: 'Status', labelAr: 'الحالة' },
        ],
        rows,
        summary: { rowCount: rows.length },
      };
    }

    case 'purchase-orders': {
      const pos = await PurchaseOrderModel.find({
        ...warehouseFilter,
        ...(Object.keys(dateFilter).length ? { orderDate: dateFilter } : {}),
      })
        .populate('supplierId', 'code name')
        .populate('warehouseId', 'code name')
        .sort({ orderDate: -1 })
        .limit(300)
        .lean();
      const rows = pos.map((po) => ({
        poNumber: po.poNumber,
        supplierName: (po.supplierId as unknown as { name?: string })?.name ?? '',
        warehouseCode: (po.warehouseId as unknown as { code?: string })?.code ?? '',
        status: po.status,
        totalAmount: po.totalAmount,
        orderDate: po.orderDate.toISOString().slice(0, 10),
      }));
      const totalSpend = Math.round(rows.reduce((s, r) => s + r.totalAmount, 0) * 100) / 100;
      return {
        reportType,
        columns: [
          { key: 'poNumber', label: 'PO #', labelAr: 'رقم أمر الشراء' },
          { key: 'supplierName', label: 'Supplier', labelAr: 'المورد' },
          { key: 'warehouseCode', label: 'Warehouse', labelAr: 'المستودع' },
          { key: 'status', label: 'Status', labelAr: 'الحالة' },
          { key: 'totalAmount', label: 'Total Amount', labelAr: 'الإجمالي' },
          { key: 'orderDate', label: 'Order Date', labelAr: 'تاريخ الطلب' },
        ],
        rows,
        summary: { rowCount: rows.length, totalSpend },
      };
    }

    case 'transfers': {
      const trFilter: Record<string, unknown> = { companyId };
      if (query.warehouseId) {
        trFilter.$or = [{ sourceWarehouseId: query.warehouseId }, { destinationWarehouseId: query.warehouseId }];
      } else if (allowedWarehouseIds !== null) {
        trFilter.$or = [
          { sourceWarehouseId: { $in: allowedWarehouseIds } },
          { destinationWarehouseId: { $in: allowedWarehouseIds } },
        ];
      }
      const transfers = await StockTransferModel.find(trFilter)
        .populate('sourceWarehouseId', 'code name')
        .populate('destinationWarehouseId', 'code name')
        .sort({ createdAt: -1 })
        .limit(300)
        .lean();
      const rows = transfers.map((t) => ({
        transferNumber: t.transferNumber,
        fromWarehouse: (t.sourceWarehouseId as unknown as { code?: string })?.code ?? '',
        toWarehouse: (t.destinationWarehouseId as unknown as { code?: string })?.code ?? '',
        status: t.status,
        itemCount: t.items.length,
        createdAt: t.createdAt.toISOString().slice(0, 10),
      }));
      return {
        reportType,
        columns: [
          { key: 'transferNumber', label: 'Transfer #', labelAr: 'رقم التحويل' },
          { key: 'fromWarehouse', label: 'Source', labelAr: 'من مستودع' },
          { key: 'toWarehouse', label: 'Destination', labelAr: 'إلى مستودع' },
          { key: 'status', label: 'Status', labelAr: 'الحالة' },
          { key: 'itemCount', label: 'Lines', labelAr: 'عدد البنود' },
          { key: 'createdAt', label: 'Date', labelAr: 'التاريخ' },
        ],
        rows,
        summary: { rowCount: rows.length },
      };
    }

    case 'adjustments': {
      const adjs = await StockAdjustmentModel.find(warehouseFilter)
        .populate('warehouseId', 'code')
        .sort({ createdAt: -1 })
        .limit(300)
        .lean();
      const rows = adjs.map((a) => ({
        adjustmentNumber: a.adjustmentNumber,
        warehouseCode: (a.warehouseId as unknown as { code?: string })?.code ?? '',
        adjustmentType: a.adjustmentType,
        reason: a.reason,
        status: a.status,
        itemCount: a.items.length,
        createdAt: a.createdAt.toISOString().slice(0, 10),
      }));
      return {
        reportType,
        columns: [
          { key: 'adjustmentNumber', label: 'Adjustment #', labelAr: 'رقم التسوية' },
          { key: 'warehouseCode', label: 'Warehouse', labelAr: 'المستودع' },
          { key: 'adjustmentType', label: 'Type', labelAr: 'النوع' },
          { key: 'reason', label: 'Reason', labelAr: 'السبب' },
          { key: 'status', label: 'Status', labelAr: 'الحالة' },
          { key: 'itemCount', label: 'Lines', labelAr: 'عدد البنود' },
          { key: 'createdAt', label: 'Date', labelAr: 'التاريخ' },
        ],
        rows,
        summary: { rowCount: rows.length },
      };
    }

    case 'stock-counts': {
      const counts = await StockCountModel.find(warehouseFilter)
        .populate('warehouseId', 'code')
        .sort({ createdAt: -1 })
        .limit(300)
        .lean();
      const rows = counts.map((c) => {
        const varianceLines = c.items.filter((i) => (i.varianceQty ?? 0) !== 0).length;
        return {
          countNumber: c.countNumber,
          warehouseCode: (c.warehouseId as unknown as { code?: string })?.code ?? '',
          countType: c.countType,
          blindCounting: c.blindCounting ? 'Yes' : 'No',
          status: c.status,
          itemCount: c.items.length,
          varianceLines,
          snapshotAt: c.snapshotAt.toISOString().slice(0, 10),
        };
      });
      return {
        reportType,
        columns: [
          { key: 'countNumber', label: 'Count #', labelAr: 'رقم الجرد' },
          { key: 'warehouseCode', label: 'Warehouse', labelAr: 'المستودع' },
          { key: 'countType', label: 'Type', labelAr: 'النوع' },
          { key: 'blindCounting', label: 'Blind', labelAr: 'جرد أعمى' },
          { key: 'status', label: 'Status', labelAr: 'الحالة' },
          { key: 'itemCount', label: 'Items', labelAr: 'الأصناف' },
          { key: 'varianceLines', label: 'Variance Lines', labelAr: 'بنود الاختلاف' },
          { key: 'snapshotAt', label: 'Snapshot Date', labelAr: 'تاريخ اللقطة' },
        ],
        rows,
        summary: { rowCount: rows.length },
      };
    }

    case 'returns': {
      const returns = await ReturnModel.find(warehouseFilter)
        .populate('warehouseId', 'code')
        .sort({ createdAt: -1 })
        .limit(300)
        .lean();
      const rows = returns.map((r) => ({
        returnNumber: r.returnNumber,
        returnType: r.returnType,
        warehouseCode: (r.warehouseId as unknown as { code?: string })?.code ?? '',
        reason: r.reason,
        status: r.status,
        itemCount: r.items.length,
        createdAt: r.createdAt.toISOString().slice(0, 10),
      }));
      return {
        reportType,
        columns: [
          { key: 'returnNumber', label: 'Return #', labelAr: 'رقم المرتجع' },
          { key: 'returnType', label: 'Type', labelAr: 'النوع' },
          { key: 'warehouseCode', label: 'Warehouse', labelAr: 'المستودع' },
          { key: 'reason', label: 'Reason', labelAr: 'السبب' },
          { key: 'status', label: 'Status', labelAr: 'الحالة' },
          { key: 'itemCount', label: 'Lines', labelAr: 'البنود' },
          { key: 'createdAt', label: 'Date', labelAr: 'التاريخ' },
        ],
        rows,
        summary: { rowCount: rows.length },
      };
    }

    default:
      throw new BadRequestError(`Unsupported report type '${String(reportType)}'`);
  }
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function exportReportFile(
  companyId: string,
  reportType: ReportType,
  format: 'csv' | 'excel',
  query: Record<string, unknown>,
  allowedWarehouseIds: string[] | null,
  lang: 'en' | 'ar' = 'en'
) {
  const report = await generateReport(companyId, reportType, query, allowedWarehouseIds);
  const headers = report.columns.map((c) => (lang === 'ar' ? c.labelAr : c.label));

  if (format === 'csv') {
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...report.rows.map((row) =>
        report.columns.map((c) => escapeCsvCell(row[c.key])).join(',')
      ),
    ];
    return {
      contentType: 'text/csv; charset=utf-8',
      filename: `stockflow-${reportType}.csv`,
      body: `\uFEFF${lines.join('\r\n')}`,
    };
  }

  // Excel SpreadsheetML 2003 XML (.xls) for rich Unicode/Arabic support
  const headerCells = headers
    .map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('');
  const dataRows = report.rows
    .map((row) => {
      const cells = report.columns
        .map((c) => {
          const val = row[c.key];
          const type = typeof val === 'number' && Number.isFinite(val) ? 'Number' : 'String';
          return `<Cell><Data ss:Type="${type}">${escapeXml(val)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="${escapeXml(reportType)}">
  <Table>
   <Row>${headerCells}</Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`;

  return {
    contentType: 'application/vnd.ms-excel; charset=utf-8',
    filename: `stockflow-${reportType}.xls`,
    body: xml,
  };
}
