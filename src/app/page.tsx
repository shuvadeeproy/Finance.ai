import React from "react";
import Link from "next/link";
import {
  Building2,
  Clock,
  Database,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { getSessionFromCookies } from "@/lib/auth";

export default async function HomePage() {
  const session = await getSessionFromCookies();

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 font-bold text-slate-950">
            W
          </div>
          <span className="text-lg font-bold tracking-tight">Welth</span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            {session ? "Open Dashboard" : "Dashboard"}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Next.js · Prisma · PostgreSQL · Plaid · Groq Llama 3
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-slate-100 sm:text-5xl">
              Manage Your Finances with{" "}
              <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                Sub-100ms AI Intelligence
              </span>
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-400">
              Full-stack personal finance platform combining encrypted Plaid bank connectivity,
              Groq Llama 3 + OCR receipt scanning, strictly user-isolated Edge caching, and
              automated serverless cron workflows for recurring transactions and budget guardrails.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  icon: Building2,
                  title: "Plaid Sync & Webhooks",
                  desc: "AES-256-GCM encrypted token storage & cursor-based /transactions/sync.",
                },
                {
                  icon: ScanLine,
                  title: "Groq Llama 3 + OCR",
                  desc: "Vision & Tesseract OCR receipt parsing with Zod-validated categorization.",
                },
                {
                  icon: Zap,
                  title: "<100ms Account Switching",
                  desc: "Per-user Edge/Upstash KV & prefetched client cache with instant tag invalidation.",
                },
                {
                  icon: Clock,
                  title: "Serverless Cron Jobs",
                  desc: "Automated recurring postings, 80%/100% budget alerts, and monthly AI digests.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-slate-800/80 bg-[#0e1526] p-4"
                  >
                    <Icon className="mb-2 h-5 w-5 text-emerald-400" />
                    <div className="text-sm font-semibold text-slate-100">{item.title}</div>
                    <div className="mt-1 text-xs text-slate-400">{item.desc}</div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Private per-user cache isolation
              </span>
              <span className="flex items-center gap-1.5">
                <Database className="h-4 w-4 text-indigo-400" />
                Prisma PostgreSQL + Sandbox fallback
              </span>
            </div>
          </div>

          <div className="flex justify-center lg:col-span-5">
            <AuthCard redirectTo="/dashboard" />
          </div>
        </div>
      </main>
    </div>
  );
}
