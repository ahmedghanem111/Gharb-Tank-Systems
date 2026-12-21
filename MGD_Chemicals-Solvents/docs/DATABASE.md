# توثيق قاعدة البيانات (MongoDB Collections)

1. **AdminUsers**: حسابات الإدارة مع الأدوار (`super_admin`, `admin`, `product_manager`, `sales_manager`) وتجزئة كلمات المرور عبر `bcryptjs`.
2. **Categories**: أقسام المنتجات (المذيبات، المواد الكيميائية، التنر والمخففات، الدهانات، الزيوت) مع `slug` مفهرس وترتيب العرض.
3. **Brands**: العلامات التجارية والمصنعين.
4. **Products**: المنتجات الكيميائية، تشمل `sku` فريد، و`slug` غير فريد، `packagingOptions`، `minimumOrderQuantity`، `pricingMode` (`quotation` | `public`)، ومرفقات `TDS` و `SDS`.
5. **Customers**: بيانات العملاء المجمعة تلقائياً من طلبات عروض الأسعار مفهرسة برقم الهاتف.
6. **Quotations**: طلبات عروض الأسعار برقم مرجعي تسلسلي (`MGD-QUO-YYYY-NNNNN`) مع حفظ لقطات (`Snapshots`) للمنتجات والعميل وسجل تغييرات الحالة (`statusHistory`).
7. **WebsiteSettings**: الإعدادات المركزية للشركة، رقم الواتساب، بيانات التواصل، ومحتوى الواجهة.
8. **ContactMessages**: رسائل صفحة تواصل معنا.
9. **AuditLogs**: سجل تدقيق العمليات الإدارية.
