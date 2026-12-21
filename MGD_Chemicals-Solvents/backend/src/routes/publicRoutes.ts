import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  getPublicBrands,
  getPublicCategories,
  getPublicCategoryBySlug,
  getPublicProductBySlug,
  getPublicProductById,
  getPublicProducts,
  getPublicSettings,
  submitContactMessage,
  submitQuotation,
} from '../controllers/publicController';

const router = Router();

const quotationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, message: 'تم إرسال طلبات كثيرة. يرجى المحاولة بعد قليل.' },
});

router.get('/settings', getPublicSettings);
router.get('/categories', getPublicCategories);
router.get('/categories/:slug', getPublicCategoryBySlug);
router.get('/brands', getPublicBrands);
router.get('/products', getPublicProducts);
router.get('/products/id/:id', getPublicProductById);
router.get('/products/:slug', getPublicProductBySlug);
router.post('/quotations', quotationLimiter, submitQuotation);
router.post('/contact', quotationLimiter, submitContactMessage);

export default router;
