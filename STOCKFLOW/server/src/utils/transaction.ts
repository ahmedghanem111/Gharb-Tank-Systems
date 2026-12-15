import mongoose, { type ClientSession } from 'mongoose';
import { getDatabaseStatus } from '../config/database.js';
import { AppError } from './AppError.js';

/**
 * Executes an inventory-critical operation inside a MongoDB ACID transaction
 * on a Replica Set. Fails safely with 503 if transactions are unavailable when required.
 */
export async function runInTransaction<T>(
  work: (session: ClientSession) => Promise<T>,
  options: { requireTransaction?: boolean } = { requireTransaction: true }
): Promise<T> {
  const { supportsTransactions } = getDatabaseStatus();
  const requireTx = options.requireTransaction ?? true;

  if (!supportsTransactions) {
    if (requireTx) {
      throw new AppError(
        'MongoDB multi-document transactions require a replica set deployment. Stock-changing operations cannot run without ACID transaction support.',
        503,
        'TRANSACTIONS_UNAVAILABLE'
      );
    }
    const session = await mongoose.startSession();
    try {
      return await work(session);
    } finally {
      await session.endSession();
    }
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
