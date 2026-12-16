# MGD Chemicals & Solvents — Arabic B2B Catalog & WhatsApp Quotation Platform

منصة أعمال متكاملة (B2B) باللغة العربية (RTL) لشركة **MGD Chemicals & Solvents** لتوريد المذيبات الصناعية، المواد الكيميائية، التنر والمخففات، الدهانات، والزيوت، مع سلة طلب عروض أسعار وإرسال منظم عبر واتساب ولوحة تحكم إدارية كاملة.

## التقنيات المستخدمة
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, React Hook Form, Zod, Lucide Icons.
- **Backend**: Node.js, Express.js, TypeScript, Mongoose, Zod, JWT, bcryptjs, Multer, Helmet, Rate Limiting.
- **Database**: MongoDB.
- **Testing**: Vitest, Supertest, MongoDB Memory Server.

## متطلبات التشغيل
- Node.js 20+
- MongoDB Server (يعمل محلياً على `mongodb://localhost:27017` أو MongoDB Atlas)

## خطوات الإعداد والتشغيل
1. انسخ ملف البيئة:
   ```bash
   cp .env.example backend/.env
   ```
   ثم حدّث القيم في `backend/.env` (خاصة `MONGODB_URI`, `JWT_SECRET`, `WHATSAPP_NUMBER`, `ADMIN_INITIAL_EMAIL`, `ADMIN_INITIAL_PASSWORD`).

2. تثبيت الاعتماديات:
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

3. تهيئة قاعدة البيانات (الأقسام الخمسة، الإعدادات، وحساب المدير الأولي):
   ```bash
   cd backend && npm run seed
   ```

4. تشغيل الخادم والواجهة:
   ```bash
   # في نافذة طرفية أولى (Backend على المنفذ 5000)
   cd backend && npm run dev

   # في نافذة طرفية ثانية (Frontend على المنفذ 5173)
   cd frontend && npm run dev
   ```

5. الدخول إلى لوحة التحكم:
   افتح `http://localhost:5173/admin/login` واستخدم بيانات `ADMIN_INITIAL_EMAIL` و `ADMIN_INITIAL_PASSWORD` من ملف `.env` (يُرجى تغيير كلمة المرور قبل النشر الفعلي).

## تشغيل الاختبارات
```bash
cd backend && npm test
```

## التوثيق الإضافي
- [توثيق قاعدة البيانات](docs/DATABASE.md)
- [توثيق واجهات برمجة التطبيقات (API)](docs/API.md)
