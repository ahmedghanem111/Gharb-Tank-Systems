import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  adminForgotPassword,
  adminLogin,
  adminResetPassword,
  getAdminMe,
} from '../controllers/authController';
import { getAuditLogs, getDashboardOverview } from '../controllers/adminOverviewController';
import {
  adminBulkToggleProducts,
  adminCreateProduct,
  adminDeleteProduct,
  adminGetProduct,
  adminListProducts,
  adminUpdateProduct,
  adminUploadDocument,
  adminUploadImage,
} from '../controllers/adminProductController';
import {
  adminCreateBrand,
  adminCreateCategory,
  adminDeleteBrand,
  adminDeleteCategory,
  adminListBrands,
  adminListCategories,
  adminReorderCategories,
  adminUpdateCategory,
} from '../controllers/adminCategoryController';
import {
  adminExportQuotationsCsv,
  adminGetCustomerDetail,
  adminGetQuotation,
  adminListContactMessages,
  adminListCustomers,
  adminListQuotations,
  adminMarkMessageRead,
  adminUpdateCustomerNotes,
  adminUpdateQuotationStatus,
} from '../controllers/adminQuotationController';
import {
  adminCreateUser,
  adminGetSettings,
  adminListUsers,
  adminUpdateSettings,
  adminUpdateUser,
} from '../controllers/adminSettingsController';
import { requireAuth, requireRole } from '../middleware/auth';
import { uploadDocument, uploadImage } from '../middleware/upload';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'محاولات تسجيل دخول كثيرة. يرجى الانتظار.' },
});

// Public auth endpoints
router.post('/auth/login', authLimiter, adminLogin);
router.post('/auth/forgot-password', authLimiter, adminForgotPassword);
router.post('/auth/reset-password', authLimiter, adminResetPassword);

// Protected admin routes
router.use(requireAuth);

router.get('/auth/me', getAdminMe);
router.get('/overview', getDashboardOverview);

// Products & Catalog (super_admin, admin, product_manager)
const productRoles = requireRole('super_admin', 'admin', 'product_manager');
router.get('/products', productRoles, adminListProducts);
router.get('/products/:id', productRoles, adminGetProduct);
router.post('/products', productRoles, adminCreateProduct);
router.patch('/products/bulk-status', productRoles, adminBulkToggleProducts);
router.put('/products/:id', productRoles, adminUpdateProduct);
router.delete('/products/:id', productRoles, adminDeleteProduct);

router.post('/upload/image', productRoles, uploadImage.single('file'), adminUploadImage);
router.post('/upload/document', productRoles, uploadDocument.single('file'), adminUploadDocument);

router.get('/categories', productRoles, adminListCategories);
router.post('/categories', productRoles, adminCreateCategory);
router.put('/categories/reorder', productRoles, adminReorderCategories);
router.put('/categories/:id', productRoles, adminUpdateCategory);
router.delete('/categories/:id', productRoles, adminDeleteCategory);

router.get('/brands', productRoles, adminListBrands);
router.post('/brands', productRoles, adminCreateBrand);
router.delete('/brands/:id', productRoles, adminDeleteBrand);

// Quotations, Customers & Messages (super_admin, admin, sales_manager)
const salesRoles = requireRole('super_admin', 'admin', 'sales_manager');
router.get('/quotations', salesRoles, adminListQuotations);
router.get('/quotations/export', salesRoles, adminExportQuotationsCsv);
router.get('/quotations/:id', salesRoles, adminGetQuotation);
router.patch('/quotations/:id/status', salesRoles, adminUpdateQuotationStatus);

router.get('/customers', salesRoles, adminListCustomers);
router.get('/customers/:id', salesRoles, adminGetCustomerDetail);
router.patch('/customers/:id/notes', salesRoles, adminUpdateCustomerNotes);

router.get('/contact-messages', salesRoles, adminListContactMessages);
router.patch('/contact-messages/:id/read', salesRoles, adminMarkMessageRead);

// Settings, Users & Audit Logs (super_admin, admin)
const adminOnly = requireRole('super_admin', 'admin');
router.get('/settings', adminOnly, adminGetSettings);
router.put('/settings', adminOnly, adminUpdateSettings);
router.get('/users', adminOnly, adminListUsers);
router.post('/users', adminOnly, adminCreateUser);
router.put('/users/:id', adminOnly, adminUpdateUser);
router.get('/audit-logs', adminOnly, getAuditLogs);

export default router;
