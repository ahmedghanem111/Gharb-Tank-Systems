import mongoose from 'mongoose';

export interface DatabaseStatus {
  connected: boolean;
  readyState: number;
  host?: string;
  name?: string;
  supportsTransactions: boolean;
}

let cachedSupportsTransactions = false;

export async function detectTransactionSupport(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    cachedSupportsTransactions = false;
    return false;
  }
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    // MongoDB multi-document ACID transactions require a replica set or mongos
    cachedSupportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
    return cachedSupportsTransactions;
  } catch {
    cachedSupportsTransactions = false;
    return false;
  }
}

export async function connectDatabase(uri: string): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(uri, {
    autoIndex: process.env.NODE_ENV !== 'production',
  });
  await detectTransactionSupport();
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
  cachedSupportsTransactions = false;
}

export function getDatabaseStatus(): DatabaseStatus {
  const readyState = mongoose.connection.readyState;
  return {
    connected: readyState === 1,
    readyState,
    host: mongoose.connection.host || undefined,
    name: mongoose.connection.name || undefined,
    supportsTransactions: cachedSupportsTransactions,
  };
}
