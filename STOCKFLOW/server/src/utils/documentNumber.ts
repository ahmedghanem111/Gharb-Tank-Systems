import type { ClientSession } from 'mongoose';
import {
  DocumentCounterModel,
  type DocumentNumberType,
} from '../models/DocumentCounter.model.js';
import { StoreSettingsModel } from '../models/StoreSettings.model.js';

const DEFAULT_PREFIXES: Record<DocumentNumberType, string> = {
  purchase_order: 'PO',
  goods_receipt: 'GRN',
  stock_issue: 'ISS',
  stock_transfer: 'TRF',
  stock_adjustment: 'ADJ',
  stock_count: 'SC',
  return: 'RET',
  reservation: 'RSV',
};

const PREFIX_FIELD_MAP: Partial<Record<DocumentNumberType, string>> = {
  purchase_order: 'purchaseOrder',
  goods_receipt: 'goodsReceipt',
  stock_issue: 'stockIssue',
  stock_transfer: 'stockTransfer',
  stock_adjustment: 'stockAdjustment',
  stock_count: 'stockCount',
  return: 'returnDoc',
};

export async function nextDocumentNumber(
  companyId: string,
  docType: DocumentNumberType,
  session?: ClientSession
): Promise<string> {
  const year = new Date().getUTCFullYear();

  const settingsQuery = StoreSettingsModel.findOne({ companyId });
  if (session) settingsQuery.session(session);
  const settings = await settingsQuery.lean();

  const field = PREFIX_FIELD_MAP[docType];
  const customPrefix =
    field && settings?.documentPrefixes
      ? (settings.documentPrefixes as unknown as Record<string, string | undefined>)[field]
      : undefined;
  const prefix = (customPrefix || DEFAULT_PREFIXES[docType]).trim().toUpperCase();

  const counter = await DocumentCounterModel.findOneAndUpdate(
    { companyId, docType, year },
    { $inc: { seq: 1 } },
    { upsert: true, new: true, session }
  );

  const padded = String(counter.seq).padStart(5, '0');
  return `${prefix}-${year}-${padded}`;
}
