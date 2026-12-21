import mongoose from 'mongoose';
import { env } from './env';
import { Product } from '../models/Product';

export async function connectDatabase(uri: string = env.mongodbUri): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);

  // Remove the legacy unique slug index so existing databases accept duplicates.
  const indexes = await Product.collection.indexes();
  const uniqueSlugIndex = indexes.find((index) => index.key?.slug === 1 && index.unique);
  if (uniqueSlugIndex?.name) {
    await Product.collection.dropIndex(uniqueSlugIndex.name);
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
