import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { stripMongoOperators } from './utils/sanitize';
import { errorHandler } from './middleware/errorHandler';
import publicRoutes from './routes/publicRoutes';
import adminRoutes from './routes/adminRoutes';
import { Category } from './models/Category';
import { Product } from './models/Product';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: [env.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 500,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Sanitize incoming payloads against NoSQL operator injection
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      req.body = stripMongoOperators(req.body);
    }
    if (req.query && typeof req.query === 'object') {
      req.query = stripMongoOperators(req.query);
    }
    next();
  });

  // Static uploaded assets
  app.use('/uploads', express.static(path.resolve(process.cwd(), env.uploadDir)));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'MGD Chemicals & Solvents API' });
  });

  // Dynamic Sitemap XML
  app.get('/sitemap.xml', async (_req, res) => {
    const baseUrl = env.frontendUrl.replace(/\/$/, '');
    const [categories, products] = await Promise.all([
      Category.find({ isActive: true }).select('slug updatedAt').lean(),
      Product.find({ isActive: true }).select('slug updatedAt').lean(),
    ]);

    const urls = [
      `${baseUrl}/`,
      `${baseUrl}/products`,
      `${baseUrl}/about`,
      `${baseUrl}/contact`,
      `${baseUrl}/faq`,
      ...categories.map((c) => `${baseUrl}/categories/${c.slug}`),
      ...products.map((p) => `${baseUrl}/products/${p.slug}/${p._id}`),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>`;
    res.header('Content-Type', 'application/xml');
    res.send(xml);
  });

  app.use('/api/public', publicRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(errorHandler);
  return app;
}
