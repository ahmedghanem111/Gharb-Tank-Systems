import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDatabase, detectTransactionSupport, disconnectDatabase } from '../src/config/database.js';

let mongodProc: ChildProcess | null = null;
let tempDir: string | null = null;

function findMongodBinary(): string {
  const candidates = [
    process.env.MONGOD_PATH,
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
    'mongod',
  ].filter(Boolean) as string[];

  for (const candidate of candidates) {
    if (candidate === 'mongod' || fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('Could not locate mongod binary for replica-set transactional tests.');
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to obtain ephemeral port'));
        return;
      }
      const { port } = addr;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function waitForPort(port: number, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await new Promise<boolean>((resolve) => {
      const socket = net.createConnection({ host: '127.0.0.1', port });
      socket.once('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.once('error', () => {
        socket.destroy();
        resolve(false);
      });
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ephemeral mongod on port ${port}`);
}

export async function setupReplicaTestDatabase(): Promise<string> {
  process.env.NODE_ENV = 'test';

  let uri = process.env.TEST_MONGODB_REPLICA_URI;

  if (!uri) {
    const bin = findMongodBinary();
    const port = await getFreePort();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stockflow-rs-'));

    mongodProc = spawn(
      bin,
      ['--port', String(port), '--dbpath', tempDir, '--replSet', 'rs0', '--bind_ip', '127.0.0.1'],
      { stdio: 'ignore' }
    );

    await waitForPort(port);

    // Connect directly first to initiate single-node replica set
    await mongoose.connect(`mongodb://127.0.0.1:${port}/admin?directConnection=true`);
    try {
      await mongoose.connection.db!.admin().command({
        replSetInitiate: {
          _id: 'rs0',
          members: [{ _id: 0, host: `127.0.0.1:${port}` }],
        },
      });
    } catch {
      // Ignore if already initiated
    }

    // Wait until elected primary
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
      if (hello.isWritablePrimary && hello.setName === 'rs0') break;
      await new Promise((r) => setTimeout(r, 200));
    }
    await mongoose.disconnect();

    uri = `mongodb://127.0.0.1:${port}/stockflow_test_rs?replicaSet=rs0&directConnection=true`;
  }

  await connectDatabase(uri);
  const txOk = await detectTransactionSupport();
  if (!txOk) {
    throw new Error('Replica set transaction support was not detected on test database.');
  }

  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  return uri;
}

export async function clearReplicaTestCollections(): Promise<void> {
  if (!mongoose.connection.db || !mongoose.connection.name.startsWith('stockflow_test_')) {
    throw new Error('Refusing to clear non-test database');
  }
  const collections = await mongoose.connection.db.collections();
  for (const c of collections) {
    await c.deleteMany({});
  }
}

export async function teardownReplicaTestDatabase(): Promise<void> {
  if (mongoose.connection.db && mongoose.connection.name.startsWith('stockflow_test_')) {
    await mongoose.connection.db.dropDatabase();
  }
  await disconnectDatabase();

  if (mongodProc) {
    await new Promise<void>((resolve) => {
      mongodProc!.once('exit', () => resolve());
      mongodProc!.kill('SIGTERM');
      setTimeout(() => {
        if (mongodProc && !mongodProc.killed) mongodProc.kill('SIGKILL');
        resolve();
      }, 3000);
    });
    mongodProc = null;
  }

  if (tempDir && fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
    tempDir = null;
  }
}
