# STOCKFLOW — Deployment & Operations Guide

## 1. Environment Configuration

Configure `server/.env` (use `server/.env.example` as reference):

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | Yes | Set to `production` in production environments |
| `PORT` | Yes | HTTP port (e.g., `5000`) |
| `MONGODB_URI` | Yes | MongoDB connection string pointing to a **Replica Set** (`?replicaSet=rs0`) |
| `CLIENT_URL` | Yes | Comma-separated allowed CORS origins (e.g., `https://erp.company.com`) |
| `JWT_ACCESS_SECRET` | Yes | Strong random secret (min 32+ chars). **Required in production.** |
| `JWT_ACCESS_EXPIRES_IN` | No | Default `15m` |
| `JWT_REFRESH_EXPIRES_DAYS` | No | Default `7` |
| `COOKIE_SECURE` | Yes (prod) | Set `true` behind HTTPS/TLS so refresh cookies use the `Secure` flag |
| `RATE_LIMIT_MAX` | No | API request limit per window (default `500`) |
| `SMTP_HOST` | Yes (prod) | SMTP server hostname used for password verification codes (Gmail: `smtp.gmail.com`) |
| `SMTP_PORT` | No | SMTP server port (default `587`) |
| `SMTP_SECURE` | No | Set `true` for implicit TLS (commonly port `465`) |
| `SMTP_USER` / `SMTP_PASSWORD` | Yes (prod) | SMTP account and password; for Gmail, use a Google App Password |
| `SMTP_FROM` | No | Optional sender address; defaults to `SMTP_USER` |

Password-change and forgotten-password codes expire after 10 minutes. Local development without SMTP returns the code in the API response for testing; production requires SMTP configuration and never exposes codes in API responses.

For Gmail, enable 2-Step Verification on the sending Google account and create an App Password. Copy `server/.env.example` to `server/.env`, set `SMTP_USER` to the Gmail address and `SMTP_PASSWORD` to the App Password, then restart the backend. Do not use your regular Google account password or commit `server/.env`.

Frontend build variables (`.env` at project root when hosting separately):
- `VITE_API_BASE_URL=https://api.company.com/api/v1`
- `VITE_USE_MOCK_FALLBACK=false` (recommended `false` outside local offline UI demos)

## 2. MongoDB Replica Set Requirement

Because STOCKFLOW posts inventory changes across `StockBalance`, `StockMovement`, `Batch`, `SerialNumber`, `StockReservation`, `AuditLog`, and operational documents atomically inside `runInTransaction()`, **MongoDB MUST run as a replica set** (or MongoDB Atlas cluster, which uses replica sets by default). On a standalone MongoDB instance, transactional stock endpoints fail safely with `503 TRANSACTIONS_UNAVAILABLE`.

For a single-node self-hosted replica set:
1. Add `replication: { replSetName: "rs0" }` to `mongod.conf`.
2. Restart `mongod` and run `rs.initiate()` once in `mongosh`.

## 3. Build & Run Commands

### Backend
```bash
cd server
npm ci --omit=dev
npm run build
npm start
```

### Frontend
```bash
npm ci
npm run build
```
Serve `dist/` via Nginx, Caddy, or a CDN with SPA fallback (`try_files $uri /index.html;`) and reverse-proxy `/api` to the Node backend.

## 4. Security & Production Hardening Checklist

- Ensure HTTPS/TLS termination is enabled in front of Node/Nginx and set `COOKIE_SECURE=true`.
- Use a dedicated `JWT_ACCESS_SECRET` (32+ bytes random hex). Never commit `.env`.
- Disable mock fallback (`VITE_USE_MOCK_FALLBACK=false`) in production builds.
- Enable regular `mongodump` / point-in-time snapshot backups of the MongoDB cluster before upgrades.
- Monitor `/api/v1/health` (returns DB connection and `transactionsSupported` flag) from load-balancer health probes.
- Run non-destructive `npm run seed:dev` only in fresh staging/demo environments (guarded so it never modifies non-empty databases).
