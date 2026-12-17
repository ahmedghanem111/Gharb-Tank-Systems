import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

const imagesDir = path.resolve(process.cwd(), env.uploadDir, 'images');
const docsDir = path.resolve(process.cwd(), env.uploadDir, 'documents');

fs.mkdirSync(imagesDir, { recursive: true });
fs.mkdirSync(docsDir, { recursive: true });

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_DOC_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp',
};

function createStorage(targetDir: string) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
      const uniqueName = `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${ext}`;
      cb(null, uniqueName);
    },
  });
}

export const uploadImage = multer({
  storage: createStorage(imagesDir),
  limits: { fileSize: env.maxImageSizeMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      cb(new AppError('Unsupported image type. Allowed: JPG, PNG, WEBP, GIF.', 400, 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

export const uploadDocument = multer({
  storage: createStorage(docsDir),
  limits: { fileSize: env.maxDocSizeMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_DOC_TYPES[ext] !== file.mimetype) {
      cb(new AppError('Unsupported file type. Allowed: PDF, JPG, JPEG, PNG, WEBP.', 400, 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

export function matchesDocumentSignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'application/pdf') return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  if (mimeType === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === 'image/webp') return buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  return false;
}
