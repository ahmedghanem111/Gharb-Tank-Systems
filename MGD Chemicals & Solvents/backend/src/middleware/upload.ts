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
const ALLOWED_DOC_MIMES = new Set(['application/pdf']);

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
      cb(new AppError('نوع الصورة غير مدعوم. المسموح: JPG, PNG, WEBP, GIF.', 400, 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

export const uploadDocument = multer({
  storage: createStorage(docsDir),
  limits: { fileSize: env.maxDocSizeMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_DOC_MIMES.has(file.mimetype)) {
      cb(new AppError('نوع المستند غير مدعوم. المسموح: PDF فقط.', 400, 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});
