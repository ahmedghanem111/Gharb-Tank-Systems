import mongoose, { type FilterQuery } from 'mongoose';
import { BatchModel } from '../models/Batch.model.js';
import { GoodsReceiptModel } from '../models/GoodsReceipt.model.js';
import { ProductModel } from '../models/Product.model.js';
import { PurchaseOrderModel } from '../models/PurchaseOrder.model.js';
import { ReturnModel } from '../models/Return.model.js';
import { StockAdjustmentModel } from '../models/StockAdjustment.model.js';
import { StockBalanceModel } from '../models/StockBalance.model.js';
import { StockCountModel } from '../models/StockCount.model.js';
import { StockIssueModel } from '../models/StockIssue.model.js';
import { StockMovementModel, type IStockMovement } from '../models/StockMovement.model.js';
import { StockTransferModel } from '../models/StockTransfer.model.js';
import { WarehouseModel } from '../models/Warehouse.model.js';

export interface DashboardQuery {
  warehouseId?: string;
  categoryId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export async function getDashboardSummary(
  companyId: string,
  allowedWarehouseIds: string[] | null,
  query: DashboardQuery
) {
  const companyOid = new mongoose.Types.ObjectId(companyId);

  const warehouseScopeIds: mongoose.Types.ObjectId[] | null = query.warehouseId
    ? [new mongoose.Types.ObjectId(query.warehouseId)]
    : allowedWarehouseIds !== null
      ? allowedWarehouseIds.map((id) => new mongoose.Types.ObjectId(id))
      : null;

  const balanceMatch: Record<string, unknown> = { companyId: companyOid };
  if (warehouseScopeIds !== null) {
    balanceMatch.warehouseId = { $in: warehouseScopeIds };
  }

  let productIdsForCategory: mongoose.Types.ObjectId[] | null = null;
  if (query.categoryId) {
    const catProducts = await ProductModel.find({
      companyId,
      categoryId: query.categoryId,
      status: { $ne: 'archived' },
    })
      .select('_id')
      .lean();
    productIdsForCategory = catProducts.map((p) => p._id);
    balanceMatch.productId = { $in: productIdsForCategory };
  }

  const movementMatch: FilterQuery<IStockMovement> = { companyId: companyOid };
  if (warehouseScopeIds !== null) movementMatch.warehouseId = { $in: warehouseScopeIds };
  if (productIdsForCategory !== null) movementMatch.productId = { $in: productIdsForCategory };
  if (query.dateFrom || query.dateTo) {
    movementMatch.postedAt = {};
    if (query.dateFrom) movementMatch.postedAt.$gte = new Date(query.dateFrom);
    if (query.dateTo) movementMatch.postedAt.$lte = new Date(query.dateTo);
  }

  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const defaultTrendStart = query.dateFrom
    ? new Date(query.dateFrom)
    : new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const whFilter: Record<string, unknown> = { companyId };
  if (warehouseScopeIds !== null) whFilter.warehouseId = { $in: warehouseScopeIds };

  const transferScopeFilter: Record<string, unknown> = { companyId };
  if (warehouseScopeIds !== null) {
    transferScopeFilter.$or = [
      { sourceWarehouseId: { $in: warehouseScopeIds } },
      { destinationWarehouseId: { $in: warehouseScopeIds } },
    ];
  }

  const [
    totalProducts,
    activeProducts,
    warehouseCount,
    balanceAgg,
    warehouseDistAgg,
    categoryDistAgg,
    productTotals,
    expiringBatches,
    expiredBatchCount,
    expiringSoonCount,
    recentMovements,
    topMovingAgg,
    trendAgg,
    pendingPoApprovals,
    openPoCount,
    pendingReceipts,
    pendingIssueApprovals,
    pendingTransferApprovals,
    inTransitTransfers,
    pendingAdjustments,
    openCounts,
    openReturns,
  ] = await Promise.all([
    ProductModel.countDocuments({ companyId, status: { $ne: 'archived' } }),
    ProductModel.countDocuments({ companyId, status: 'active' }),
    WarehouseModel.countDocuments({
      companyId,
      isActive: true,
      ...(warehouseScopeIds !== null ? { _id: { $in: warehouseScopeIds } } : {}),
    }),
    StockBalanceModel.aggregate([
      { $match: balanceMatch },
      {
        $group: {
          _id: null,
          totalUnitsOnHand: { $sum: '$onHandQty' },
          totalReservedQty: { $sum: '$reservedQty' },
          totalAvailableQty: { $sum: '$availableQty' },
          totalIncomingQty: { $sum: '$incomingQty' },
          totalOutgoingQty: { $sum: '$outgoingQty' },
          totalInTransitQty: { $sum: '$inTransitQty' },
          totalStockValue: { $sum: { $multiply: ['$onHandQty', '$unitCost'] } },
        },
      },
    ]),
    StockBalanceModel.aggregate([
      { $match: balanceMatch },
      {
        $group: {
          _id: '$warehouseId',
          onHandQty: { $sum: '$onHandQty' },
          reservedQty: { $sum: '$reservedQty' },
          availableQty: { $sum: '$availableQty' },
          inTransitQty: { $sum: '$inTransitQty' },
          stockValue: { $sum: { $multiply: ['$onHandQty', '$unitCost'] } },
        },
      },
      {
        $lookup: {
          from: 'warehouses',
          localField: '_id',
          foreignField: '_id',
          as: 'warehouse',
        },
      },
      { $unwind: '$warehouse' },
      {
        $project: {
          warehouseId: '$_id',
          code: '$warehouse.code',
          name: '$warehouse.name',
          nameAr: '$warehouse.nameAr',
          onHandQty: 1,
          reservedQty: 1,
          availableQty: 1,
          inTransitQty: 1,
          stockValue: { $round: ['$stockValue', 2] },
        },
      },
      { $sort: { stockValue: -1 } },
    ]),
    StockBalanceModel.aggregate([
      { $match: balanceMatch },
      {
        $lookup: {
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $group: {
          _id: '$product.categoryId',
          units: { $sum: '$onHandQty' },
          stockValue: { $sum: { $multiply: ['$onHandQty', '$unitCost'] } },
        },
      },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          categoryId: '$_id',
          name: { $ifNull: ['$category.name', 'Uncategorized'] },
          nameAr: { $ifNull: ['$category.nameAr', 'غير مصنف'] },
          units: 1,
          stockValue: { $round: ['$stockValue', 2] },
        },
      },
      { $sort: { stockValue: -1 } },
      { $limit: 8 },
    ]),
    // Product-level alert computation against reorderPoint
    StockBalanceModel.aggregate([
      { $match: balanceMatch },
      {
        $group: {
          _id: '$productId',
          onHandQty: { $sum: '$onHandQty' },
          reservedQty: { $sum: '$reservedQty' },
          availableQty: { $sum: '$availableQty' },
        },
      },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      { $match: { 'product.status': 'active' } },
      {
        $project: {
          productId: '$_id',
          sku: '$product.sku',
          name: '$product.name',
          nameAr: '$product.nameAr',
          reorderPoint: '$product.reorderPoint',
          minStockLevel: '$product.minStockLevel',
          onHandQty: 1,
          reservedQty: 1,
          availableQty: 1,
        },
      },
    ]),
    BatchModel.find({
      companyId,
      ...(warehouseScopeIds !== null ? { warehouseId: { $in: warehouseScopeIds } } : {}),
      quantity: { $gt: 0 },
      expiryDate: { $lte: in30Days },
    })
      .populate('productId', 'sku name nameAr')
      .populate('warehouseId', 'code name nameAr')
      .sort({ expiryDate: 1 })
      .limit(10)
      .lean(),
    BatchModel.countDocuments({
      companyId,
      ...(warehouseScopeIds !== null ? { warehouseId: { $in: warehouseScopeIds } } : {}),
      quantity: { $gt: 0 },
      expiryDate: { $lt: now },
    }),
    BatchModel.countDocuments({
      companyId,
      ...(warehouseScopeIds !== null ? { warehouseId: { $in: warehouseScopeIds } } : {}),
      quantity: { $gt: 0 },
      expiryDate: { $gte: now, $lte: in30Days },
    }),
    StockMovementModel.find(movementMatch)
      .populate('productId', 'sku name nameAr')
      .populate('warehouseId', 'code name nameAr')
      .populate('locationId', 'code fullPath')
      .sort({ postedAt: -1 })
      .limit(10)
      .lean(),
    StockMovementModel.aggregate([
      { $match: movementMatch },
      {
        $group: {
          _id: '$productId',
          movementCount: { $sum: 1 },
          totalVolume: { $sum: { $abs: '$quantityDelta' } },
          inboundQty: {
            $sum: { $cond: [{ $gt: ['$quantityDelta', 0] }, '$quantityDelta', 0] },
          },
          outboundQty: {
            $sum: { $cond: [{ $lt: ['$quantityDelta', 0] }, { $abs: '$quantityDelta' }, 0] },
          },
        },
      },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $project: {
          productId: '$_id',
          sku: '$product.sku',
          name: '$product.name',
          nameAr: '$product.nameAr',
          movementCount: 1,
          totalVolume: 1,
          inboundQty: 1,
          outboundQty: 1,
        },
      },
      { $sort: { totalVolume: -1 } },
      { $limit: 8 },
    ]),
    StockMovementModel.aggregate([
      {
        $match: {
          ...movementMatch,
          postedAt: {
            $gte: defaultTrendStart,
            ...(query.dateTo ? { $lte: new Date(query.dateTo) } : {}),
          },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$postedAt' } },
          inbound: {
            $sum: { $cond: [{ $gt: ['$quantityDelta', 0] }, '$quantityDelta', 0] },
          },
          outbound: {
            $sum: { $cond: [{ $lt: ['$quantityDelta', 0] }, { $abs: '$quantityDelta' }, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          date: '$_id',
          inbound: 1,
          outbound: 1,
        },
      },
    ]),
    PurchaseOrderModel.countDocuments({ ...whFilter, status: 'pending_approval' }),
    PurchaseOrderModel.countDocuments({
      ...whFilter,
      status: { $in: ['approved', 'partially_received'] },
    }),
    GoodsReceiptModel.countDocuments({
      ...whFilter,
      status: { $in: ['draft', 'submitted', 'under_inspection', 'approved'] },
    }),
    StockIssueModel.countDocuments({ ...whFilter, status: 'pending_approval' }),
    StockTransferModel.countDocuments({ ...transferScopeFilter, status: 'pending_approval' }),
    StockTransferModel.countDocuments({
      ...transferScopeFilter,
      status: { $in: ['in_transit', 'partially_received'] },
    }),
    StockAdjustmentModel.countDocuments({ ...whFilter, status: 'pending_approval' }),
    StockCountModel.countDocuments({
      ...whFilter,
      status: { $in: ['in_progress', 'submitted', 'under_review', 'recount'] },
    }),
    ReturnModel.countDocuments({
      ...whFilter,
      status: { $in: ['submitted', 'under_inspection', 'approved'] },
    }),
  ]);

  const kpiRow = balanceAgg[0] ?? {
    totalUnitsOnHand: 0,
    totalReservedQty: 0,
    totalAvailableQty: 0,
    totalIncomingQty: 0,
    totalOutgoingQty: 0,
    totalInTransitQty: 0,
    totalStockValue: 0,
  };

  const lowStockAlerts = productTotals
    .filter((p) => p.availableQty <= p.reorderPoint)
    .sort((a, b) => a.availableQty - b.availableQty);

  const outOfStockCount = lowStockAlerts.filter((p) => p.availableQty <= 0).length;
  const lowStockCount = lowStockAlerts.filter((p) => p.availableQty > 0).length;

  return {
    kpis: {
      totalProducts,
      activeProducts,
      warehouseCount,
      totalUnitsOnHand: kpiRow.totalUnitsOnHand,
      totalReservedQty: kpiRow.totalReservedQty,
      totalAvailableQty: kpiRow.totalAvailableQty,
      totalIncomingQty: kpiRow.totalIncomingQty,
      totalOutgoingQty: kpiRow.totalOutgoingQty,
      totalInTransitQty: kpiRow.totalInTransitQty,
      totalStockValue: Math.round((kpiRow.totalStockValue ?? 0) * 100) / 100,
      lowStockCount,
      outOfStockCount,
      expiredBatchCount,
      expiringSoonCount,
      pendingApprovalsCount:
        pendingPoApprovals +
        pendingIssueApprovals +
        pendingTransferApprovals +
        pendingAdjustments,
    },
    pendingDocuments: {
      purchaseOrderApprovals: pendingPoApprovals,
      openPurchaseOrders: openPoCount,
      pendingReceipts,
      stockIssueApprovals: pendingIssueApprovals,
      transferApprovals: pendingTransferApprovals,
      inTransitTransfers,
      adjustmentApprovals: pendingAdjustments,
      openStockCounts: openCounts,
      openReturns,
    },
    warehouseDistribution: warehouseDistAgg,
    categoryDistribution: categoryDistAgg,
    topMovingProducts: topMovingAgg,
    movementTrend: trendAgg,
    lowStockAlerts: lowStockAlerts.slice(0, 10),
    expiringBatches,
    recentMovements,
  };
}
