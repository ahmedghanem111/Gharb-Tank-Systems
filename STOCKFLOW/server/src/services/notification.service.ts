import type { ClientSession, FilterQuery } from 'mongoose';
import { NotificationModel, type INotification } from '../models/Notification.model.js';
import { NotFoundError } from '../utils/AppError.js';
import { buildPaginationMeta, parseListQuery } from '../utils/pagination.js';

export async function emitOperationalNotification(
  params: {
    companyId: string;
    userId?: string;
    category: INotification['category'];
    title: string;
    titleAr: string;
    message: string;
    messageAr: string;
    actionLink: string;
    dedupeUnread?: boolean;
  },
  session?: ClientSession
) {
  if (params.dedupeUnread) {
    const query = NotificationModel.findOne({
      companyId: params.companyId,
      category: params.category,
      title: params.title,
      isRead: false,
    });
    if (session) query.session(session);
    const exists = await query.lean();
    if (exists) return exists;
  }

  const doc = {
    companyId: params.companyId,
    userId: params.userId,
    category: params.category,
    title: params.title,
    titleAr: params.titleAr,
    message: params.message,
    messageAr: params.messageAr,
    actionLink: params.actionLink,
    isRead: false,
  };

  if (session) {
    const [created] = await NotificationModel.create([doc], { session });
    return created;
  }
  return NotificationModel.create(doc);
}

export async function listNotifications(
  query: Record<string, unknown>,
  companyId: string,
  userId?: string
) {
  const { page, pageSize, skip, sort } = parseListQuery(
    query,
    ['createdAt', 'isRead', 'category'],
    'createdAt'
  );

  const filter: FilterQuery<INotification> = {
    companyId,
    $or: [{ userId: { $exists: false } }, { userId: null }, ...(userId ? [{ userId }] : [])],
  };

  if (query.category) filter.category = query.category;
  if (query.isRead === 'true') filter.isRead = true;
  if (query.isRead === 'false') filter.isRead = false;

  const [items, total, unreadCount] = await Promise.all([
    NotificationModel.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
    NotificationModel.countDocuments(filter),
    NotificationModel.countDocuments({ ...filter, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    meta: buildPaginationMeta(total, page, pageSize),
  };
}

export async function markNotificationRead(id: string, companyId: string) {
  const updated = await NotificationModel.findOneAndUpdate(
    { _id: id, companyId },
    { $set: { isRead: true } },
    { new: true }
  ).lean();
  if (!updated) throw new NotFoundError('Notification');
  return updated;
}

export async function markAllNotificationsRead(companyId: string, userId?: string) {
  await NotificationModel.updateMany(
    {
      companyId,
      isRead: false,
      $or: [{ userId: { $exists: false } }, { userId: null }, ...(userId ? [{ userId }] : [])],
    },
    { $set: { isRead: true } }
  );
  return { markedAllRead: true };
}
