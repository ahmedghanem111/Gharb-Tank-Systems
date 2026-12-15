import type { FilterQuery } from 'mongoose';
import { ProductModel } from '../models/Product.model.js';
import { StockBalanceModel } from '../models/StockBalance.model.js';
import { StockIssueModel, type IStockIssue } from '../models/StockIssue.model.js';
import { StockMovementModel } from '../models/StockMovement.model.js';
import { StockReservationModel } from '../models/StockReservation.model.js';
import { StoreSettingsModel } from '../models/StoreSettings.model.js';
import { WarehouseModel } from '../models/Warehouse.model.js';
import { WarehouseLocationModel } from '../models/WarehouseLocation.model.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/AppError.js';
import { nextDocumentNumber } from '../utils/documentNumber.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';
import { runInTransaction } from '../utils/transaction.js';
import { recordAuditEvent, type AuditActor } from './audit.service.js';
import { emitOperationalNotification } from './notification.service.js';
import { adjustPendingCounters } from './stockBalance.service.js';
import { postStockTransaction, reverseStockTransaction } from './stockEngine.service.js';
import { releaseReservation, reserveStock } from './stockReservation.service.js';

export interface StockIssueItemInput {
  productId: string;
  locationId: string;
  requestedQty: number;
  batchNumber?: string;
  serialNumbers?: string[];
}

export async function listStockIssues(
  query: Record<string, unknown>,
  companyId: string,
  allowedWarehouseIds: string[] | null
) {
  const { page, pageSize, skip, sort, search } = parseListQuery(
    query,
    ['issueNumber', 'status', 'postedAt', 'createdAt'],
    'createdAt'
  );
  const filter: FilterQuery<IStockIssue> = { companyId };
  if (query.warehouseId) filter.warehouseId = query.warehouseId;
  else if (allowedWarehouseIds !== null) filter.warehouseId = { $in: allowedWarehouseIds };
  if (query.status) filter.status = query.status;
  if (query.reason) filter.reason = { $regex: String(query.reason), $options: 'i' };
  if (search) {
    filter.$or = [
      { issueNumber: { $regex: search, $options: 'i' } },
      { recipient: { $regex: search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    StockIssueModel.find(filter)
      .populate('warehouseId', 'code name nameAr')
      .populate('items.productId', 'sku name nameAr baseUnit trackingType')
      .populate('items.locationId', 'code fullPath')
      .sort(sort)
      .skip(skip)
      .limit(pageSize)
      .lean(),
    StockIssueModel.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, pageSize) };
}

export async function getStockIssueById(id: string, companyId: string) {
  const doc = await StockIssueModel.findOne({ _id: id, companyId })
    .populate('warehouseId', 'code name nameAr')
    .populate('items.productId', 'sku name nameAr baseUnit trackingType')
    .populate('items.locationId', 'code fullPath')
    .lean();
  if (!doc) throw new NotFoundError('StockIssue');
  return doc;
}

export async function createStockIssue(
  companyId: string,
  payload: {
    warehouseId: string;
    reason: string;
    recipient?: string;
    department?: string;
    costCenter?: string;
    externalReference?: string;
    notes?: string;
    items: StockIssueItemInput[];
  },
  actor: AuditActor
) {
  if (!payload.items.length) {
    throw new BadRequestError('StockIssue must contain at least one item line');
  }

  const wh = await WarehouseModel.findOne({ _id: payload.warehouseId, companyId }).lean();
  if (!wh || wh.status !== 'active') throw new BadRequestError('Invalid or inactive warehouse');

  const productIds = [...new Set(payload.items.map((i) => String(i.productId)))];
  const products = await ProductModel.find({
    _id: { $in: productIds },
    companyId,
    status: 'active',
  }).lean();
  const productById = new Map(products.map((p) => [String(p._id), p]));

  for (const item of payload.items) {
    if (!Number.isFinite(item.requestedQty) || item.requestedQty <= 0) {
      throw new BadRequestError('requestedQty must be greater than 0');
    }
    const prod = productById.get(String(item.productId));
    if (!prod) {
      throw new BadRequestError('One or more products are invalid, inactive, or outside company scope');
    }
    const loc = await WarehouseLocationModel.findOne({
      _id: item.locationId,
      companyId,
      warehouseId: payload.warehouseId,
    }).lean();
    if (!loc || loc.status === 'blocked') {
      throw new BadRequestError('Invalid or blocked issue location');
    }
    if (prod.trackingType === 'serial' && item.serialNumbers?.length) {
      const normalized = item.serialNumbers.map((s) => s.trim().toUpperCase()).filter(Boolean);
      if (new Set(normalized).size !== item.requestedQty) {
        throw new BadRequestError(
          `Product '${prod.sku}' serialNumbers count must match requestedQty (${item.requestedQty})`
        );
      }
    }
  }

  return runInTransaction(async (session) => {
    const issueNumber = await nextDocumentNumber(companyId, 'stock_issue', session);
    const [created] = await StockIssueModel.create(
      [
        {
          companyId,
          issueNumber,
          warehouseId: payload.warehouseId,
          reason: payload.reason,
          recipient: payload.recipient,
          department: payload.department,
          costCenter: payload.costCenter,
          externalReference: payload.externalReference,
          items: payload.items.map((i) => ({
            productId: i.productId,
            locationId: i.locationId,
            requestedQty: i.requestedQty,
            allocatedQty: 0,
            pickedQty: 0,
            issuedQty: 0,
            batchNumber: i.batchNumber?.trim().toUpperCase(),
            serialNumbers: (i.serialNumbers ?? []).map((s) => s.trim().toUpperCase()),
          })),
          notes: payload.notes ?? '',
          status: 'draft',
          requestedBy: actor.userId,
        },
      ],
      { session }
    );

    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'CREATE_STOCK_ISSUE',
        module: 'StockIssues',
        recordLabel: issueNumber,
        referenceNumber: issueNumber,
        outcome: 'success',
      },
      session
    );

    return created.toObject();
  });
}

export async function submitStockIssue(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(async (session) => {
    const issue = await StockIssueModel.findOne({ _id: id, companyId }).session(session);
    if (!issue) throw new NotFoundError('StockIssue');
    if (issue.status !== 'draft') throw new ConflictError(`Cannot submit issue from '${issue.status}'`);
    issue.status = 'pending_approval';
    await issue.save({ session });
    await recordAuditEvent(
      {
        companyId,
        actor,
        action: 'SUBMIT_STOCK_ISSUE',
        module: 'StockIssues',
        recordLabel: issue.issueNumber,
        referenceNumber: issue.issueNumber,
        outcome: 'success',
      },
      session
    );
    return issue.toObject();
  });
}

export async function approveStockIssue(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(
    async (session) => {
      const issue = await StockIssueModel.findOne({ _id: id, companyId }).session(session);
      if (!issue) throw new NotFoundError('StockIssue');
      if (!['draft', 'pending_approval'].includes(issue.status)) {
        throw new ConflictError(`Cannot approve issue from '${issue.status}'`);
      }

      const settings = await StoreSettingsModel.findOne({ companyId }).session(session).lean();
      const autoReserve = settings?.autoReserveOnApproval ?? true;
      const allowNegative = settings?.allowNegativeStock ?? false;

      for (let idx = 0; idx < issue.items.length; idx++) {
        const item = issue.items[idx];
        if (autoReserve) {
          const rsv = await reserveStock(
            {
              companyId,
              productId: String(item.productId),
              warehouseId: String(issue.warehouseId),
              locationId: String(item.locationId),
              quantity: item.requestedQty,
              referenceType: 'stock_issue',
              referenceNumber: issue.issueNumber,
              referenceId: String(issue._id),
              idempotencyKey: `issue-approve:${issue._id}:item:${idx}`,
              batchNumber: item.batchNumber,
              serialNumbers: item.serialNumbers,
            },
            actor,
            session
          );
          item.reservationId = rsv.reservation._id as unknown as typeof item.reservationId;
          item.allocatedQty = item.requestedQty;
        } else if (!allowNegative) {
          const bal = await StockBalanceModel.findOne({
            companyId,
            productId: item.productId,
            warehouseId: issue.warehouseId,
            locationId: item.locationId,
          })
            .session(session)
            .lean();
          const available = bal ? Math.max(0, bal.onHandQty - bal.reservedQty) : 0;
          if (available < item.requestedQty) {
            throw new ConflictError(
              `Insufficient available stock to approve issue line (${available} available, ${item.requestedQty} requested)`
            );
          }
        }

        await adjustPendingCounters({
          session,
          companyId,
          productId: String(item.productId),
          warehouseId: String(issue.warehouseId),
          locationId: String(item.locationId),
          outgoingDelta: item.requestedQty,
        });
      }

      issue.status = 'approved';
      issue.approvedBy = actor.userId as unknown as typeof issue.approvedBy;
      await issue.save({ session });

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'APPROVE_STOCK_ISSUE',
          module: 'StockIssues',
          recordLabel: issue.issueNumber,
          referenceNumber: issue.issueNumber,
          newValues: { autoReserved: autoReserve },
          outcome: 'success',
        },
        session
      );

      return issue.toObject();
    },
    { requireTransaction: true }
  );
}

export async function postStockIssue(
  id: string,
  companyId: string,
  idempotencyKey: string,
  actor: AuditActor
) {
  const replay = await StockIssueModel.findOne({
    companyId,
    idempotencyKey,
    status: 'posted',
  }).lean();
  if (replay) return { idempotentReplay: true, issue: replay };

  return runInTransaction(
    async (session) => {
      const issue = await StockIssueModel.findOne({ _id: id, companyId }).session(session);
      if (!issue) throw new NotFoundError('StockIssue');
      if (issue.status === 'posted') {
        if (issue.idempotencyKey === idempotencyKey) {
          return { idempotentReplay: true, issue: issue.toObject() };
        }
        throw new ConflictError(`StockIssue '${issue.issueNumber}' is already posted`);
      }
      if (!['approved', 'picking', 'ready_for_dispatch'].includes(issue.status)) {
        throw new ConflictError(
          `StockIssue must be approved before posting (current: '${issue.status}')`
        );
      }

      const movements = [];
      for (let idx = 0; idx < issue.items.length; idx++) {
        const item = issue.items[idx];

        // Release remaining reservation atomically inside same transaction prior to outbound deduction
        if (item.reservationId) {
          const rsv = await StockReservationModel.findById(item.reservationId).session(session).lean();
          const releaseQty = rsv ? Math.min(rsv.remainingQty, item.allocatedQty || item.requestedQty) : 0;
          if (releaseQty > 0) {
            await releaseReservation(
              {
                companyId,
                reservationId: String(item.reservationId),
                quantity: releaseQty,
                idempotencyKey: `${idempotencyKey}:rel:${idx}`,
                reason: `Dispatched via ${issue.issueNumber}`,
              },
              actor,
              session
            );
          }
        }

        const posted = await postStockTransaction(
          {
            companyId,
            productId: String(item.productId),
            warehouseId: String(issue.warehouseId),
            locationId: String(item.locationId),
            type: 'stock_issue',
            direction: 'outbound',
            quantity: item.requestedQty,
            referenceNumber: issue.issueNumber,
            referenceType: 'stock_issue',
            referenceId: String(issue._id),
            idempotencyKey: `${idempotencyKey}:item:${idx}`,
            batchNumber: item.batchNumber,
            serialNumbers: item.serialNumbers,
            notes: issue.reason,
          },
          actor,
          session
        );
        movements.push(posted.movement);
        item.pickedQty = item.requestedQty;
        item.issuedQty = item.requestedQty;

        await adjustPendingCounters({
          session,
          companyId,
          productId: String(item.productId),
          warehouseId: String(issue.warehouseId),
          locationId: String(item.locationId),
          outgoingDelta: -item.requestedQty,
        });
      }

      issue.status = 'posted';
      issue.idempotencyKey = idempotencyKey;
      issue.postedAt = new Date();
      issue.postedBy = actor.userId as unknown as typeof issue.postedBy;
      await issue.save({ session });

      await emitOperationalNotification(
        {
          companyId,
          category: 'transfer',
          title: `Stock Issue ${issue.issueNumber} dispatched`,
          titleAr: `تم صرف إذن المخزون ${issue.issueNumber}`,
          message: `Dispatched ${issue.items.length} item(s) (${issue.reason}).`,
          messageAr: `تم صرف ${issue.items.length} صنف (${issue.reason}).`,
          actionLink: '/stock-issues',
        },
        session
      );

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'POST_STOCK_ISSUE',
          module: 'StockIssues',
          recordLabel: issue.issueNumber,
          referenceNumber: issue.issueNumber,
          outcome: 'success',
        },
        session
      );

      return { idempotentReplay: false, issue: issue.toObject(), movements };
    },
    { requireTransaction: true }
  );
}

export async function cancelStockIssue(id: string, companyId: string, actor: AuditActor) {
  return runInTransaction(
    async (session) => {
      const issue = await StockIssueModel.findOne({ _id: id, companyId }).session(session);
      if (!issue) throw new NotFoundError('StockIssue');
      if (['posted', 'reversed', 'cancelled'].includes(issue.status)) {
        throw new ConflictError(`Cannot cancel issue in status '${issue.status}'`);
      }

      const wasApproved = ['approved', 'picking', 'ready_for_dispatch'].includes(issue.status);
      for (let idx = 0; idx < issue.items.length; idx++) {
        const item = issue.items[idx];
        if (item.reservationId) {
          const rsv = await StockReservationModel.findById(item.reservationId).session(session).lean();
          if (rsv && rsv.remainingQty > 0) {
            await releaseReservation(
              {
                companyId,
                reservationId: String(item.reservationId),
                idempotencyKey: `cancel-issue:${issue._id}:item:${idx}`,
                reason: `StockIssue ${issue.issueNumber} cancelled`,
              },
              actor,
              session
            );
          }
        }
        if (wasApproved) {
          await adjustPendingCounters({
            session,
            companyId,
            productId: String(item.productId),
            warehouseId: String(issue.warehouseId),
            locationId: String(item.locationId),
            outgoingDelta: -item.requestedQty,
          });
        }
      }

      issue.status = 'cancelled';
      await issue.save({ session });

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'CANCEL_STOCK_ISSUE',
          module: 'StockIssues',
          recordLabel: issue.issueNumber,
          referenceNumber: issue.issueNumber,
          outcome: 'success',
        },
        session
      );

      return issue.toObject();
    },
    { requireTransaction: true }
  );
}

export async function reversePostedStockIssue(
  id: string,
  companyId: string,
  idempotencyKey: string,
  reason: string,
  actor: AuditActor
) {
  const replay = await StockIssueModel.findOne({
    companyId,
    reverseIdempotencyKey: idempotencyKey,
    status: 'reversed',
  }).lean();
  if (replay) return { idempotentReplay: true, issue: replay, reversals: [] };

  return runInTransaction(
    async (session) => {
      const issue = await StockIssueModel.findOne({ _id: id, companyId }).session(session);
      if (!issue) throw new NotFoundError('StockIssue');
      if (issue.status === 'reversed') {
        if (issue.reverseIdempotencyKey === idempotencyKey) {
          return { idempotentReplay: true, issue: issue.toObject(), reversals: [] };
        }
        throw new ConflictError(`StockIssue '${issue.issueNumber}' has already been reversed`);
      }
      if (issue.status !== 'posted') {
        throw new ConflictError('Only posted StockIssues can be reversed');
      }

      const movements = await StockMovementModel.find({
        companyId,
        referenceType: 'stock_issue',
        referenceId: issue._id,
        type: 'stock_issue',
      }).session(session);

      const reversals = [];
      for (let i = 0; i < movements.length; i++) {
        const rev = await reverseStockTransaction(
          {
            companyId,
            movementId: String(movements[i]._id),
            idempotencyKey: `${idempotencyKey}:rev:${i}`,
            reason,
          },
          actor,
          session
        );
        reversals.push(rev.reversalMovement);
      }

      issue.status = 'reversed';
      issue.reverseIdempotencyKey = idempotencyKey;
      await issue.save({ session });

      await recordAuditEvent(
        {
          companyId,
          actor,
          action: 'REVERSE_STOCK_ISSUE',
          module: 'StockIssues',
          recordLabel: issue.issueNumber,
          referenceNumber: issue.issueNumber,
          newValues: { reason, reversalsCount: reversals.length },
          outcome: 'success',
        },
        session
      );

      return { idempotentReplay: false, issue: issue.toObject(), reversals };
    },
    { requireTransaction: true }
  );
}
