# 💰 Welth – AI-Powered Personal Finance Platform

[![Ask GitHub Copilot](https://img.shields.io/badge/Ask-GitHub%20Copilot-blue?logo=github)](https://github.com/shuvadeeproy/Finance.ai)

<div align="center">

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

</div>

*Built with [GitHub Copilot](https://github.com/features/copilot) 🤖*

---

![Next.js](https://img.shields.io/badge/Next.js_15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

*Built with [GitHub Copilot](https://github.com/features/copilot) 🤖*

**An AI-powered financial management platform that helps you track, analyze, and optimize your spending with real-time insights, automated budgeting, and smart receipt scanning.**

[Live Demo](#live-demo) • [Features](#-features) • [Tech Stack](#-tech-stack) • [Quick Start](#-quick-start) • [Deployment](#-deployment)

</div>

---

## 📸 Screenshots

| Landing Page | Dashboard | AI Receipt Scanner |
|:---:|:---:|:---:|
| Dark SaaS landing with hero, stats & testimonials | Real-time KPIs, charts & transaction table | Groq Vision OCR with auto-categorization |

---

## ✨ Features

### 🏦 Multi-Account Banking
- **Plaid Integration** — Connect real bank accounts, credit cards & investments via Plaid Link
- **Sandbox Simulator** — Built-in bank simulator works without Plaid credentials
- **Instant Account Switching** — Sub-100ms account switching via per-user Edge caching & client prefetching

### 🤖 AI-Powered Intelligence
- **Smart Receipt Scanner** — Upload a receipt photo → Groq Vision AI extracts merchant, items, total & category automatically
- **AI Spending Insights** — Groq Llama 3 analyzes your transactions to generate summaries, anomalies & savings recommendations
- **Auto-Categorization** — 14 finance categories with AI + keyword-based classification

### 📊 Analytics & Budgeting
- **Interactive Dashboard** — KPI cards, cashflow bar charts & category donut charts (Recharts)
- **Budget Guardrails** — Set monthly budgets with real-time progress tracking & threshold alerts
- **Transaction Management** — Search, filter, bulk delete, and manual entry with recurring support

### ⚡ Automated Workflows
- **Serverless Cron Jobs** — 4 automated workflows (recurring transactions, Plaid sync, budget alerts, monthly insights)
- **Dashboard Control Panel** — Inspect logs & manually trigger any workflow from the UI
- **Webhook Support** — Real-time Plaid transaction webhooks with cursor-based sync

### 🔒 Security
- **AES-256-GCM Encryption** — Plaid access tokens encrypted at rest
- **JWT Authentication** — Secure HttpOnly cookie sessions with bcrypt password hashing
- **Constant-Time Auth** — Cron endpoints use timing-safe Bearer token verification

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | Next.js 15 (App Router, React Server Components) |
| **Language** | TypeScript (strict mode) |
| **Database** | PostgreSQL + Prisma ORM |
| **Banking** | Plaid SDK (Link, Transactions Sync, Webhooks) |
| **AI / Vision** | Groq SDK — Qwen 3.8-27B (Vision), GPT-OSS 120B (Text) |
| **OCR Fallback** | Tesseract.js (local WASM-based OCR) |
| **Styling** | Tailwind CSS v4 |
| **Charts** | Recharts |
| **Caching** | Upstash Redis (distributed) / In-memory (local) |
| **Auth** | JWT (jose) + bcryptjs |
| **Validation** | Zod |
| **Deployment** | Vercel (Serverless Functions + Cron) |
| **Database Hosting** | Neon (Serverless PostgreSQL) |

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** ≥ 18
- **npm** ≥ 9

### 1. Clone & Install

```bash
git clone https://github.com/shuvadeeproy/Finance.ai.git
cd Finance.ai
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
# Required for persistent data (get free DB at neon.tech)
DATABASE_URL="postgresql://user:pass@host/dbname?sslmode=require"

# Required for auth & encryption
JWT_SECRET="your-32-char-random-secret"
ENCRYPTION_KEY="your-64-hex-char-key"
CRON_SECRET="your-cron-secret"

# Optional — AI Receipt Scanning & Insights (console.groq.com)
GROQ_API_KEY="gsk_..."
GROQ_TEXT_MODEL="openai/gpt-oss-120b"
GROQ_VISION_MODEL="qwen/qwen3.8-27b"

# Optional — Real Bank Connectivity (dashboard.plaid.com)
PLAID_CLIENT_ID=""
PLAID_SECRET=""
PLAID_ENV="sandbox"
```

> **💡 Zero-Config Mode:** Skip all env vars — the app runs with an in-memory demo store, built-in bank simulator, and deterministic receipt parser. No external services needed!

### 3. Set Up Database (if using PostgreSQL)

```bash
npx prisma generate
npx prisma db push
npm run db:seed
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) → Click **Launch Instant Demo Workspace** or create an account.

## 📦 Deployment

### Vercel

1. Push the latest commit to your GitHub repository.
2. In Vercel, import the repo (or link existing project) and enable **Automatic Deployments**.
3. Add the required environment variables (see **Quick Start** for names):
   - `GROQ_API_KEY`
   - `GROQ_TEXT_MODEL` (default: `openai/gpt-oss-120b`)
   - `GROQ_VISION_MODEL` (default: `qwen/qwen3.8-27b`)
   - `DATABASE_URL`, `JWT_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET`, etc.
4. Click **Redeploy** on the latest deployment (Deployments → ⋯ → Redeploy) to apply changes.

> **⚠️ Security tip:** Never commit your `.env` file. Keep API keys only in Vercel’s env‑var UI or a secret manager.

---

## 🧪 Testing

```bash
# Run all 6 test suites
npm test

# Type checking
npm run typecheck

# Lint
npm run lint

# Production build
npm run build
```

---

## 📁 Project Structure

```
Finance.ai/
├── prisma/
│   ├── schema.prisma          # Database models (User, Account, Transaction, etc.)
│   └── seed.ts                # Demo data seeder
├── src/
│   ├── app/
│   │   ├── page.tsx           # Landing page (Welth SaaS homepage)
│   │   ├── dashboard/
│   │   │   └── page.tsx       # Dashboard (SSR with auth gate)
│   │   └── api/
│   │       ├── auth/session/  # Login, register, demo, logout
│   │       ├── accounts/      # CRUD + overview with Edge cache
│   │       ├── transactions/  # Create, bulk delete
│   │       ├── budget/        # Budget guardrail management
│   │       ├── ai/
│   │       │   ├── scan-receipt/   # Groq Vision + OCR receipt extraction
│   │       │   └── insights/      # AI spending analysis
│   │       ├── plaid/         # Link token, exchange, sync, webhooks
│   │       ├── cron/          # 4 automated workflow endpoints
│   │       ├── workflows/     # Workflow logs & manual triggers
│   │       └── notifications/ # Mark-as-read
│   ├── components/
│   │   ├── DashboardClient.tsx      # Full interactive dashboard
│   │   ├── AuthCard.tsx             # Login/register/demo card
│   │   ├── Charts.tsx               # Cashflow & category charts
│   │   ├── ReceiptScannerModal.tsx   # AI receipt scanner UI
│   │   └── PlaidConnectModal.tsx     # Bank connection modal
│   └── lib/
│       ├── ai.ts              # Groq Vision + OCR + deterministic parser
│       ├── auth.ts            # JWT session management
│       ├── cache.ts           # Per-user Edge cache (Redis/memory)
│       ├── categories.ts      # 14 finance categories + keyword matching
│       ├── cron-jobs.ts       # 4 cron job runners
│       ├── crypto.ts          # AES-256-GCM encryption
│       ├── demo-store.ts      # In-memory seeded demo database
│       ├── plaid.ts           # Plaid SDK + sandbox simulator
│       ├── store.ts           # Data access layer (Prisma/demo fallback)
│       └── types.ts           # TypeScript interfaces
├── vercel.json                # Cron schedules
├── .env.example               # Environment variable template
└── package.json
```

---

## ☁️ Deployment

### Vercel + Neon (Recommended)

1. **Create a free PostgreSQL database** on [neon.tech](https://neon.tech)
2. **Push schema & seed:**
   ```bash
   DATABASE_URL="your_neon_url" npx prisma db push
   DATABASE_URL="your_neon_url" npm run db:seed
   ```
3. **Push to GitHub:**
   ```bash
   git add -A && git commit -m "Deploy" && git push origin main
   ```
4. **Import on Vercel** → [vercel.com](https://vercel.com) → Add New Project → Import repo
5. **Add Environment Variables** in Vercel:
   | Variable | Required | Value |
   |----------|----------|-------|
   | `DATABASE_URL` | ✅ | Neon pooled connection string |
   | `JWT_SECRET` | ✅ | `openssl rand -hex 32` |
   | `ENCRYPTION_KEY` | ✅ | `openssl rand -hex 32` |
   | `CRON_SECRET` | ✅ | `openssl rand -hex 32` |
   | `GROQ_API_KEY` | Optional | From [console.groq.com](https://console.groq.com) |
   | `GROQ_TEXT_MODEL` | Optional | `openai/gpt-oss-120b` |
   | `GROQ_VISION_MODEL` | Optional | `qwen/qwen3.8-27b` |
   | `PLAID_CLIENT_ID` | Optional | From [dashboard.plaid.com](https://dashboard.plaid.com) |
   | `PLAID_SECRET` | Optional | Plaid sandbox secret |
   | `PLAID_ENV` | Optional | `sandbox` |
6. **Click Deploy** ✅

> **⚠️ Vercel Hobby Plan:** Cron schedules in `vercel.json` are set to once-daily to comply with Hobby plan limits.

### Alternative: Railway or Render
Deploy with a managed Postgres add-on, set the same env vars, and use `npm run build` / `npm start`.

---

## 🔧 API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/session` | `GET` | Get current session |
| `/api/auth/session` | `POST` | Login / Register / Demo launch |
| `/api/auth/session` | `DELETE` | Logout |
| `/api/accounts` | `GET` | List accounts |
| `/api/accounts` | `POST` | Create manual account |
| `/api/accounts/[id]/overview` | `GET` | Account overview (cached) |
| `/api/transactions` | `POST` | Create transaction |
| `/api/transactions` | `DELETE` | Bulk delete transactions |
| `/api/budget` | `PUT` | Update budget guardrail |
| `/api/ai/scan-receipt` | `POST` | AI receipt extraction |
| `/api/ai/insights` | `POST` | Generate AI spending insights |
| `/api/plaid/create-link-token` | `POST` | Plaid Link token |
| `/api/plaid/exchange-token` | `POST` | Exchange Plaid public token |
| `/api/plaid/sync` | `POST` | Sync Plaid transactions |
| `/api/workflows` | `GET/POST` | List logs / Trigger cron job |
| `/api/notifications` | `PATCH` | Mark notifications read |

---

## 📄 License

MIT

---

<div align="center">

Made with 💙 by **Shuvadeep Roy**

Built with Next.js, Prisma, Plaid & Groq AI

</div>
