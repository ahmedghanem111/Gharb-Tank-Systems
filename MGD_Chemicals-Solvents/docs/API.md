# توثيق واجهات برمجة التطبيقات (REST API)

## المسارات العامة (`/api/public`)
- `GET /api/public/settings` — جلب إعدادات الموقع وبيانات التواصل ورقم الواتساب.
- `GET /api/public/categories` — جلب الأقسام النشطة.
- `GET /api/public/categories/:slug` — تفاصيل قسم محدد.
- `GET /api/public/brands` — العلامات التجارية النشطة.
- `GET /api/public/products` — البحث والتصفية والترتيب وتقسيم الصفحات للمنتجات النشطة.
- `GET /api/public/products/:slug` — تفاصيل المنتج والمنتجات ذات الصلة.
- `POST /api/public/quotations` — التحقق من الطلب وحفظه في MongoDB وتوليد رابط واتساب المشفر.
- `POST /api/public/contact` — إرسال رسالة من صفحة تواصل معنا.

## مسارات الإدارة (`/api/admin`) — محمية بـ JWT و RBAC
- `POST /api/admin/auth/login` — تسجيل دخول الإدارة.
- `GET /api/admin/auth/me` — التحقق من الجلسة الحالية.
- `GET /api/admin/overview` — إحصائيات لوحة التحكم الفعلية من قاعدة البيانات.
- `GET/POST/PUT/DELETE /api/admin/products` — إدارة المنتجات + `PATCH /api/admin/products/bulk-status`.
- `POST /api/admin/upload/image` & `POST /api/admin/upload/document` — رفع الصور ومستندات PDF.
- `GET/POST/PUT/DELETE /api/admin/categories` — إدارة الأقسام مع حماية الأقسام المرتبطة بمنتجات.
- `GET /api/admin/quotations`, `GET /api/admin/quotations/export`, `PATCH /api/admin/quotations/:id/status`.
- `GET /api/admin/customers`, `GET /api/admin/contact-messages`.
- `GET/PUT /api/admin/settings`, `GET/POST/PUT /api/admin/users`, `GET /api/admin/audit-logs`.
