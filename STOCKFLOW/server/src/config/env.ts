import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../.env') });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    API_PREFIX: z.string().startsWith('/').default('/api/v1'),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required').default('mongodb://127.0.0.1:27017/stockflow'),
    CLIENT_URL: z.string().default('http://localhost:5173'),
    BODY_LIMIT: z.string().default('1mb'),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900_000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(500),
    JWT_ACCESS_SECRET: z.string().min(16).optional(),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    SMTP_HOST: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().trim().min(1).optional()
    ),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: z.string().optional().transform((v) => v === 'true'),
    SMTP_USER: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().trim().min(1).optional()
    ),
    SMTP_PASSWORD: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(1).optional()
    ),
    SMTP_FROM: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().trim().email().optional()
    ),
    COOKIE_SECURE: z
      .string()
      .optional()
      .transform((v) => v === 'true'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && !data.JWT_ACCESS_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET (min 16 chars) is required in production',
      });
    }
    if (data.NODE_ENV === 'production' && (!data.SMTP_HOST || !(data.SMTP_FROM || data.SMTP_USER))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SMTP_HOST'],
        message: 'SMTP_HOST and SMTP_FROM (or SMTP_USER) are required in production for password verification emails',
      });
    }
    if (Boolean(data.SMTP_USER) !== Boolean(data.SMTP_PASSWORD)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SMTP_USER'],
        message: 'SMTP_USER and SMTP_PASSWORD must be configured together',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  JWT_ACCESS_SECRET:
    parsed.data.JWT_ACCESS_SECRET ?? 'stockflow-dev-only-jwt-secret-change-in-prod',
};
