import { StoreSettingsModel } from '../models/StoreSettings.model.js';
import { NotFoundError } from '../utils/AppError.js';

export async function getStoreSettings(companyId: string) {
  const settings = await StoreSettingsModel.findOne({ companyId }).lean();
  if (!settings) throw new NotFoundError('StoreSettings');
  return settings;
}

export async function upsertStoreSettings(companyId: string, payload: Record<string, unknown>) {
  const updated = await StoreSettingsModel.findOneAndUpdate(
    { companyId },
    { $set: { ...payload, companyId } },
    { new: true, upsert: true, runValidators: true }
  ).lean();
  return updated;
}
