# Welth — Full-Stack AI Finance Platform

A full-stack personal finance platform built with **Next.js (App Router)**, **Prisma**, **PostgreSQL**, **Plaid**, **Groq / Llama 3**, **OCR**, **per-user Edge caching**, and **Vercel Serverless Cron Jobs**.

## Core Architecture

1. **PostgreSQL + Prisma Data Layer ([prisma/schema.prisma](prisma/schema.prisma))**
   - Models `User`, `PlaidItem` (AES-256-GCM encrypted `accessTokenEncrypted`), `Account`, `Transaction`, `Budget`, `ReceiptScan`, `AiInsight`, `Notification`, and `CronExecutionLog`.
   - When `DATABASE_URL` is unset, the repository layer (`src/lib/store.ts`) transparently uses an in-memory seeded demo store (`src/lib/demo-store.ts`) so the app runs immediately out-of-the-box.

2. **Plaid Bank Connectivity & Webhooks (`src/lib/plaid.ts`, `src/app/api/plaid/*`)**
   - `POST /api/plaid/create-link-token`: Creates official Plaid Link tokens (or switches to the built-in Sandbox Institution Simulator when `PLAID_CLIENT_ID`/`PLAID_SECRET` are unset).
   - `POST /api/plaid/exchange-token`: Exchanges `public_token` for `access_token`, encrypts at rest, and imports accounts.
   - `POST /api/plaid/sync` & `POST /api/plaid/webhook`: Cursor-based `/transactions/sync` ingestion with automatic per-user cache invalidation.

3. **Groq / Llama 3 + OCR Pipeline (`src/lib/ai.ts`, `src/app/api/ai/*`)**
   - `POST /api/ai/scan-receipt`: Extracts receipt fields via Groq Vision (`GROQ_VISION_MODEL`) or local `tesseract.js` OCR + Groq Llama 3 (`GROQ_TEXT_MODEL`) structured JSON (`zod`-validated), with deterministic fallback if `GROQ_API_KEY` is unset.
   - `POST /api/ai/insights`: Generates executive summaries, category highlights, spending anomalies, and savings recommendations.

4. **Per-User Edge Caching (`src/lib/cache.ts`, `src/app/api/accounts/[id]/overview/route.ts`)**
   - Uses strictly user-keyed Upstash Redis (`UPSTASH_REDIS_REST_URL`) or Next.js/in-memory tag-invalidated cache + `Cache-Control: private, max-age=30, stale-while-revalidate=120` + client-side prefetching so account switching resolves in `<100ms` without leaking private financial data across users.

5. **Serverless Cron Workflows (`vercel.json`, `src/lib/cron-jobs.ts`, `src/app/api/cron/*`)**
   - `/api/cron/recurring-transactions` (`0 0 * * *`)
   - `/api/cron/plaid-sync` (`0 */4 * * *`)
   - `/api/cron/budget-alerts` (`0 */6 * * *`)
   - `/api/cron/monthly-insights` (`0 1 1 * *`)
   - Authenticated with constant-time `CRON_SECRET` Bearer verification and inspectable/triggerable from the dashboard's **Serverless Cron Workflows** tab.

## Quick Start

```bash
cp .env.example .env
# Optional: configure DATABASE_URL, PLAID_CLIENT_ID/SECRET, GROQ_API_KEY
npm install
npx prisma generate
# When DATABASE_URL is configured:
npx prisma db push && npm run db:seed
npm run dev
```

Open `http://localhost:3000` and click **Launch Instant Demo Workspace** (or register a new account).
