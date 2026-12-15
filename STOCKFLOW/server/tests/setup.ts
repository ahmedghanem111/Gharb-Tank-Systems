import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/stockflow_test_suite';

export async function setupTestDatabase(): Promise<void> {
  process.env.NODE_ENV = 'test';
  await connectDatabase(TEST_DB_URI);
  // Ensure unique indexes are built before tests assert duplicate key behavior
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.syncIndexes())
  );
}

export async function clearTestCollections(): Promise<void> {
  if (!mongoose.connection.db || !mongoose.connection.name.startsWith('stockflow_test_')) {
    throw new Error('Refusing to clear non-test database');
  }
  const collections = await mongoose.connection.db.collections();
  for (const collection of collections) {
    await collection.deleteMany({});
  }
}

export async function teardownTestDatabase(): Promise<void> {
  if (mongoose.connection.db && mongoose.connection.name.startsWith('stockflow_test_')) {
    await mongoose.connection.db.dropDatabase();
  }
  await disconnectDatabase();
}
