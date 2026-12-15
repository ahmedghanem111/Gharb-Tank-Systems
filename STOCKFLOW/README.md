# STOCKFLOW — Enterprise Inventory & Warehouse Management System

STOCKFLOW is a full-stack bilingual (English / Arabic with RTL & LTR layout support) enterprise Inventory & Warehouse Management System built on React 19, TypeScript, Express.js, and MongoDB/Mongoose.

## Architecture Overview

- **Frontend (`src/`)**: React 19 + TypeScript + Vite + Tailwind CSS + Zustand + React Router + TanStack Table + Recharts. Route-level code splitting via `React.lazy` & `Suspense`.
- **Backend (`server/`)**: Node.js + Express + TypeScript + Mongoose + Zod validation + Helmet + Rate Limiting + JWT Access Tokens + HttpOnly Refresh Token rotation with family reuse detection.
- **Core Stock Ledger & Transaction Engine (`server/src/services/stockEngine.service.ts`)**: All stock-changing operations post through a centralized transactional engine inside MongoDB ACID sessions. Direct edits to `StockBalance` are prevented; every adjustment writes an immutable `StockMovement` ledger entry and an `AuditLog`.

## Key Implemented Modules

1. **Authentication & Security**: First-time setup bootstrap (`/api/v1/auth/bootstrap`), JWT login (`/login`), HttpOnly refresh cookie rotation with token-family reuse revocation (`/refresh`), `/logout`, `/logout-all`, brute-force lockout, password change/reset, RBAC permission guards (`403` + denied audit logs), and company/branch/warehouse isolation.
2. **Organization & Master Data**: Companies, Branches, Warehouses, Hierarchical Locations (`Zone → Rack → Shelf → Bin`), Categories, Brands, Units of Measure, Products (barcodes, variants, tracking modes `none|batch|serial|expiry`, thresholds), Suppliers.
3. **Inventory & Traceability**: Multi-warehouse balances (`onHand`, `reserved`, `available`, `incoming`, `outgoing`, `inTransit`), Stock Reservations, Batches & Expiry (FIFO/FEFO, quarantine/recall), Serial Numbers, Immutable Movement Ledger & Reversals.
4. **Operational Workflows**:
   - **Purchase Orders**: Multi-line POs, submit, approve, partial/full receiving tracking.
   - **Goods Receiving**: PO-linked or direct receipts, barcode scanning, QC inspection, transactional posting.
   - **Stock Issues**: Outbound requests, auto-reservation on approval, picking/posting, and transactional reversal.
   - **Inter-Warehouse Transfers**: Source dispatch (`transfer_out` + `inTransitQty`) and partial/full destination receiving (`transfer_in`).
   - **Stock Adjustments & Blind Stocktaking**: Approval-gated adjustments; full/cycle blind counts with automated reconciliation adjustment generation.
   - **Returns**: Customer, supplier, and internal returns with condition inspection (`good|damaged|quarantined|rejected`) before sellable restocking.
5. **Analytics, Reporting & Governance**: Live MongoDB aggregations on Dashboard, 14 real-time Reports with UTF-8 CSV & Excel (`.xls`) exports, operational Notifications, User & Role Permission Matrix, Audit Logs with JSON payload diff viewer, and Store Settings.

## Running Locally

### Prerequisites
- Node.js 20+
- MongoDB 7+ or 8+ running as a **Replica Set** (required for ACID multi-document stock transactions). See `DEPLOYMENT.md` for replica set initialization details.

### Backend Setup
```bash
cd server
cp .env.example .env
npm install
npm run seed:dev   # Optional: safely seeds initial demo company/data ONLY if DB is empty
npm run dev
```

### Frontend Setup
```bash
npm install
npm run dev
```
The Vite dev server proxies `/api/*` requests to `http://localhost:5000`. Open `http://localhost:5173`. If the database is uninitialized, the UI guides you through initializing your first company and Super Admin account.

## Automated Testing

- **Backend (24 tests covering Models, Auth/Security/Isolation, REST API, Stock Engine ACID, and E2E Workflows against an ephemeral MongoDB Replica Set)**:
  ```bash
  cd server
  npm test
  ```
- **Frontend (Vitest + React Testing Library)**:
  ```bash
  npm test
  ```
