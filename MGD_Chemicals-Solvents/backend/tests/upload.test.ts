import express from 'express';
import fs from 'fs/promises';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { matchesDocumentSignature, uploadDocument } from '../src/middleware/upload';
import { AppError } from '../src/utils/errors';

const app = express();
app.post('/upload', uploadDocument.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new AppError('No file', 400, 'NO_FILE');
    const bytes = await fs.readFile(req.file.path);
    if (!matchesDocumentSignature(bytes, req.file.mimetype)) {
      await fs.unlink(req.file.path);
      throw new AppError('Invalid signature', 400, 'INVALID_FILE_CONTENT');
    }
    await fs.unlink(req.file.path);
    res.status(201).json({ success: true });
  } catch (error) {
    next(error);
  }
});
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const appError = error instanceof AppError ? error : undefined;
  res.status(appError?.statusCode || 500).json({ code: appError?.code || 'ERROR' });
});

const validSamples = [
  { name: 'sample.pdf', type: 'application/pdf', bytes: Buffer.from('%PDF-1.7 sample') },
  { name: 'sample.jpg', type: 'image/jpeg', bytes: Buffer.from([0xff, 0xd8, 0xff, 0x00]) },
  { name: 'sample.jpeg', type: 'image/jpeg', bytes: Buffer.from([0xff, 0xd8, 0xff, 0x00]) },
  { name: 'sample.png', type: 'image/png', bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { name: 'sample.webp', type: 'image/webp', bytes: Buffer.from('RIFF0000WEBP') },
];

describe('document upload validation', () => {
  it.each(validSamples)('accepts matching $name content', async (sample) => {
    const response = await request(app).post('/upload').attach('file', sample.bytes, { filename: sample.name, contentType: sample.type });
    expect(response.status).toBe(201);
  });

  it('rejects extensions and MIME types outside the supported list', async () => {
    const response = await request(app).post('/upload').attach('file', Buffer.from('not an image'), { filename: 'sample.gif', contentType: 'image/gif' });
    expect(response.status).toBe(400);
  });

  it('rejects a supported extension and MIME type with a mismatched signature', async () => {
    const response = await request(app).post('/upload').attach('file', Buffer.from('not a pdf'), { filename: 'sample.pdf', contentType: 'application/pdf' });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_FILE_CONTENT');
  });
});
