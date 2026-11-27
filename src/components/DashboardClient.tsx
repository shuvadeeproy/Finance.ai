"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Building2,
  Check,
  Clock,
  CreditCard,
  Database,
  Landmark,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  ScanLine,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { FINANCE_CATEGORIES } from "@/lib/categories";
import type { AccountOverviewPayload, CronLogDTO, UserDTO } from "@/lib/types";
import { CashflowBarChart, CategoryDonutChart } from "./Charts";
import { PlaidConnectModal } from "./PlaidConnectModal";
import { ReceiptScannerModal } from "./ReceiptScannerModal";

interface CacheTelemetry {
  status: "HIT" | "MISS" | "CLIENT";
  layer: string;
  latencyMs: number;
}

export function DashboardClient({
  user,
  initialOverview,
  initialCronLogs,
}: {
  user: UserDTO;
  initialOverview: AccountOverviewPayload;
  initialCronLogs: CronLogDTO[];
}) {
  const router = useRouter();
  const [overview, setOverview] = useState<AccountOverviewPayload>(initialOverview);
  const [activeAccountId, setActiveAccountId] = useState<string>(
    initialOverview.account?.id || "all"
  );
  const [cacheTelemetry, setCacheTelemetry] = useState<CacheTelemetry>({
    status: "HIT",
    layer: "SSR_INITIAL",
    latencyMs: 12,
  });
  const [switching, setSwitching] = useState(false);

  // Client-side per-account warm cache for instant <5ms switches + background revalidation
  const clientCacheRef = useRef<Map<string, AccountOverviewPayload>>(
    new Map([[initialOverview.account?.id || "all", initialOverview]])
  );

  const [activeTab, setActiveTab] = useState<"overview" | "insights" | "workflows">("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [selectedTxIds, setSelectedTxIds] = useState<string[]>([]);

  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showPlaidModal, setShowPlaidModal] = useState(false);
  const [showAddTxModal, setShowAddTxModal] = useState(false);
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(initialOverview.stats.budgetAmount));

  const [syncingPlaid, setSyncingPlaid] = useState(false);
  const [generatingInsights, setGeneratingInsights] = useState(false);
  const [cronLogs, setCronLogs] = useState<CronLogDTO[]>(initialCronLogs);
  const [runningCronJob, setRunningCronJob] = useState<string | null>(null);

  // Add Transaction form state
  const [txAmount, setTxAmount] = useState("");
  const [txType, setTxType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [txCategory, setTxCategory] = useState("Groceries");
  const [txMerchant, setTxMerchant] = useState("");
  const [txDescription, setTxDescription] = useState("");
  const [txRecurring, setTxRecurring] = useState(false);
  const [txInterval, setTxInterval] = useState<"MONTHLY" | "WEEKLY" | "DAILY" | "YEARLY">("MONTHLY");
  const [submittingTx, setSubmittingTx] = useState(false);

  // Add Account form state
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState<"CHECKING" | "SAVINGS" | "CREDIT" | "INVESTMENT">("CHECKING");
  const [accBalance, setAccBalance] = useState("2500");
  const [submittingAcc, setSubmittingAcc] = useState(false);

  const fetchOverview = useCallback(
    async (targetId: string, bypassClientCache = false) => {
      const started = performance.now();
      const warm = clientCacheRef.current.get(targetId);
      if (warm && !bypassClientCache) {
        setOverview(warm);
        setActiveAccountId(targetId);
        setCacheTelemetry({
          status: "HIT",
          layer: "CLIENT_PREFETCH",
          latencyMs: Math.max(1, Math.round(performance.now() - started)),
        });
      } else {
        setSwitching(true);
      }

      try {
        const res = await fetch(`/api/accounts/${encodeURIComponent(targetId)}/overview`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        const totalRoundTrip = Math.max(1, Math.round(performance.now() - started));
        const { cache, ...payload } = data;
        clientCacheRef.current.set(targetId, payload);
        setOverview(payload);
        setActiveAccountId(targetId);
        setBudgetInput(String(payload.stats.budgetAmount));
        if (!warm || bypassClientCache) {
          setCacheTelemetry({
            status: cache?.status || "MISS",
            layer: cache?.layer || "MEMORY_EDGE",
            latencyMs: cache?.latencyMs ?? totalRoundTrip,
          });
        }
      } finally {
        setSwitching(false);
      }
    },
    []
  );

  // Prefetch sibling accounts silently for sub-100ms switching
  useEffect(() => {
    const idsToPrefetch = ["all", ...overview.accounts.map((a) => a.id)].filter(
      (id) => id !== activeAccountId && !clientCacheRef.current.has(id)
    );
    if (idsToPrefetch.length === 0) return;

    const timer = setTimeout(() => {
      for (const id of idsToPrefetch.slice(0, 4)) {
        fetch(`/api/accounts/${encodeURIComponent(id)}/overview`)
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data) {
              const { cache: _c, ...payload } = data;
              void _c;
              clientCacheRef.current.set(id, payload);
            }
          })
          .catch(() => {});
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [overview.accounts, activeAccountId]);

  const refreshAll = useCallback(async () => {
    clientCacheRef.current.clear();
    await fetchOverview(activeAccountId, true);
  }, [activeAccountId, fetchOverview]);

  const filteredTransactions = useMemo(() => {
    return overview.transactions.filter((tx) => {
      const matchesCategory = categoryFilter === "ALL" || tx.category === categoryFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        tx.description.toLowerCase().includes(q) ||
        (tx.merchantName || "").toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [overview.transactions, categoryFilter, searchQuery]);

  const unreadCount = overview.notifications.filter((n) => !n.read).length;

  async function handlePlaidSync() {
    setSyncingPlaid(true);
    try {
      await fetch("/api/plaid/sync", { method: "POST" });
      await refreshAll();
    } finally {
      setSyncingPlaid(false);
    }
  }

  async function handleGenerateInsights() {
    setGeneratingInsights(true);
    try {
      const res = await fetch("/api/ai/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: activeAccountId === "all" ? null : activeAccountId,
        }),
      });
      if (res.ok) {
        await refreshAll();
      }
    } finally {
      setGeneratingInsights(false);
    }
  }

  async function handleRunCron(jobName: string) {
    setRunningCronJob(jobName);
    try {
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobName }),
      });
      const data = await res.json();
      if (res.ok && data.logs) {
        setCronLogs(data.logs);
        await refreshAll();
      }
    } finally {
      setRunningCronJob(null);
    }
  }

  async function handleSaveBudget() {
    const val = parseFloat(budgetInput);
    if (!Number.isFinite(val) || val <= 0) return;
    await fetch("/api/budget", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: val, alertThreshold: 0.8 }),
    });
    setEditingBudget(false);
    await refreshAll();
  }

  async function handleBulkDelete() {
    if (selectedTxIds.length === 0) return;
    await fetch("/api/transactions", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedTxIds }),
    });
    setSelectedTxIds([]);
    await refreshAll();
  }

  async function handleCreateTransaction(e: React.FormEvent) {
    e.preventDefault();
    const targetAcc =
      activeAccountId !== "all" ? activeAccountId : overview.accounts[0]?.id;
    const amount = parseFloat(txAmount);
    if (!targetAcc || !Number.isFinite(amount) || amount <= 0) return;

    setSubmittingTx(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: targetAcc,
          amount,
          type: txType,
          category: txCategory,
          merchantName: txMerchant || undefined,
          description: txDescription || txMerchant || txCategory,
          date: new Date().toISOString(),
          isRecurring: txRecurring,
          recurringInterval: txRecurring ? txInterval : null,
        }),
      });
      if (res.ok) {
        setShowAddTxModal(false);
        setTxAmount("");
        setTxMerchant("");
        setTxDescription("");
        setTxRecurring(false);
        await refreshAll();
      }
    } finally {
      setSubmittingTx(false);
    }
  }

  async function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    const bal = parseFloat(accBalance);
    if (!accName.trim() || !Number.isFinite(bal)) return;
    setSubmittingAcc(true);
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: accName.trim(),
          type: accType,
          currentBalance: bal,
        }),
      });
      if (res.ok) {
        setShowAddAccountModal(false);
        setAccName("");
        await refreshAll();
      }
    } finally {
      setSubmittingAcc(false);
    }
  }

  async function handleMarkNotificationsRead() {
    await fetch("/api/notifications", { method: "PATCH" });
    await refreshAll();
  }

  async function handleLogout() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b14]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 font-bold text-slate-950">
              W
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-slate-100">Welth</span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  AI Finance
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Database className="h-3 w-3" />
                <span>
                  {overview.storageMode === "POSTGRES_PRISMA"
                    ? "PostgreSQL (Prisma)"
                    : "Local Demo Store (set DATABASE_URL for Postgres)"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Edge Cache Telemetry Pill */}
            <div
              title="Per-user Edge/Data cache telemetry measured on account switch"
              className="flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900 px-3 py-1 text-[11px]"
            >
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-semibold text-emerald-400">{cacheTelemetry.status}</span>
              <span className="text-slate-500">·</span>
              <span className="tabular-nums font-medium text-slate-200">
                {cacheTelemetry.latencyMs}ms
              </span>
              <span className="hidden text-slate-500 sm:inline">({cacheTelemetry.layer})</span>
            </div>

            <button
              type="button"
              onClick={handlePlaidSync}
              disabled={syncingPlaid}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingPlaid ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Sync Plaid</span>
            </button>

            <button
              type="button"
              onClick={() => setShowReceiptModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <ScanLine className="h-3.5 w-3.5" />
              <span>Scan Receipt</span>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications((v) => !v)}
                className="relative rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-800 bg-[#0e1526] p-3 shadow-2xl">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">Notifications</span>
                    <button
                      type="button"
                      onClick={handleMarkNotificationsRead}
                      className="text-[11px] text-emerald-400 hover:text-emerald-300"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {overview.notifications.length === 0 ? (
                      <div className="py-4 text-center text-xs text-slate-500">All caught up.</div>
                    ) : (
                      overview.notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            n.read
                              ? "border-slate-800/70 bg-slate-900/40 text-slate-400"
                              : "border-emerald-500/30 bg-emerald-500/5 text-slate-200"
                          }`}
                        >
                          <div className="font-medium">{n.title}</div>
                          <div className="mt-0.5 text-[11px] text-slate-400">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title={`Signed in as ${user.email}`}
              className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Account Switcher Strip */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-slate-100">
                Welcome back, {user.name}
              </h1>
              <p className="text-xs text-slate-400">
                Switch accounts instantaneously via per-user Edge caching &amp; prefetched summaries
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPlaidModal(true)}
                className="flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3 py-2 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-500/25"
              >
                <Building2 className="h-3.5 w-3.5" />
                Connect Bank (Plaid)
              </button>
              <button
                type="button"
                onClick={() => setShowAddAccountModal(true)}
                className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Account
              </button>
            </div>
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => fetchOverview("all")}
              className={`flex shrink-0 items-center gap-2.5 rounded-2xl border px-4 py-3 text-left transition ${
                activeAccountId === "all"
                  ? "border-emerald-500/70 bg-emerald-500/10 text-slate-100"
                  : "border-slate-800 bg-[#0e1526] text-slate-400 hover:border-slate-700"
              }`}
            >
              <Wallet className="h-4 w-4 text-emerald-400" />
              <div>
                <div className="text-xs font-semibold">All Accounts</div>
                <div className="tabular-nums text-[11px] text-slate-400">
                  Net ${overview.stats.totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
              </div>
            </button>

            {overview.accounts.map((acc) => {
              const selected = activeAccountId === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => fetchOverview(acc.id)}
                  className={`flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                    selected
                      ? "border-emerald-500/70 bg-emerald-500/10 text-slate-100"
                      : "border-slate-800 bg-[#0e1526] text-slate-300 hover:border-slate-700"
                  }`}
                >
                  {acc.type === "CREDIT" ? (
                    <CreditCard className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Landmark className="h-4 w-4 text-indigo-400" />
                  )}
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <span>{acc.name}</span>
                      {acc.mask && <span className="text-[10px] text-slate-500">••{acc.mask}</span>}
                    </div>
                    <div className="tabular-nums text-[11px] text-slate-400">
                      {acc.type === "CREDIT" ? "Balance " : ""}
                      ${acc.currentBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-800/80 bg-[#0e1526] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{overview.account ? `${overview.account.name} Balance` : "Total Net Worth"}</span>
              {switching && <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />}
            </div>
            <div className="tabular-nums mt-2 text-2xl font-bold text-slate-100">
              $
              {(overview.account
                ? overview.account.currentBalance
                : overview.stats.totalBalance
              ).toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              {overview.account?.institutionName || `${overview.accounts.length} linked accounts`}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-[#0e1526] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Monthly Income</span>
              <ArrowUpRight className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="tabular-nums mt-2 text-2xl font-bold text-emerald-400">
              +${overview.stats.monthlyIncome.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              Savings rate: {overview.stats.savingsRate}%
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-[#0e1526] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Monthly Expenses</span>
              <ArrowDownRight className="h-4 w-4 text-rose-400" />
            </div>
            <div className="tabular-nums mt-2 text-2xl font-bold text-rose-400">
              -${overview.stats.monthlyExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              Recurring burn: ${overview.stats.recurringMonthlyTotal.toFixed(2)}/mo
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-[#0e1526] p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Monthly Budget Guardrail</span>
              {!editingBudget ? (
                <button
                  type="button"
                  onClick={() => setEditingBudget(true)}
                  className="text-[11px] text-emerald-400 hover:underline"
                >
                  Edit
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSaveBudget}
                  className="flex items-center gap-0.5 text-[11px] text-emerald-400"
                >
                  <Check className="h-3 w-3" /> Save
                </button>
              )}
            </div>

            {editingBudget ? (
              <input
                type="number"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            ) : (
              <div className="tabular-nums mt-2 text-2xl font-bold text-slate-100">
                {overview.stats.budgetUsedPercent}%
                <span className="ml-1.5 text-xs font-normal text-slate-400">
                  of ${overview.stats.budgetAmount.toLocaleString()}
                </span>
              </div>
            )}

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${Math.min(100, overview.stats.budgetUsedPercent)}%` }}
                className={`h-full rounded-full transition-all ${
                  overview.stats.budgetUsedPercent >= 100
                    ? "bg-rose-500"
                    : overview.stats.budgetUsedPercent >= 80
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                }`}
              />
            </div>
          </div>
        </section>

        {/* Sub-Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "overview"
                ? "bg-slate-800 text-slate-100"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Analytics &amp; Transactions
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("insights")}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "insights"
                ? "bg-slate-800 text-emerald-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Groq AI Insights
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("workflows")}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "workflows"
                ? "bg-slate-800 text-indigo-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Serverless Cron Workflows
          </button>
        </div>

        {/* TAB 1: Overview & Transactions */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid gap-4 lg:grid-cols-2">
              <CashflowBarChart data={overview.dailySeries} />
              <CategoryDonutChart data={overview.categoryBreakdown} />
            </div>

            <div className="rounded-2xl border border-slate-800/80 bg-[#0e1526] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">Transactions</h3>
                  <p className="text-xs text-slate-400">
                    {filteredTransactions.length} item(s) · AI-categorized &amp; Plaid-synced
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search merchant or note..."
                      className="rounded-xl border border-slate-800 bg-slate-950/70 py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="ALL">All Categories</option>
                    {FINANCE_CATEGORIES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  {selectedTxIds.length > 0 && (
                    <button
                      type="button"
                      onClick={handleBulkDelete}
                      className="flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/25"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete ({selectedTxIds.length})
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowAddTxModal(true)}
                    className="flex items-center gap-1 rounded-xl bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Transaction
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-3">
                        <input
                          type="checkbox"
                          checked={
                            filteredTransactions.length > 0 &&
                            selectedTxIds.length === filteredTransactions.length
                          }
                          onChange={(e) =>
                            setSelectedTxIds(
                              e.target.checked ? filteredTransactions.map((t) => t.id) : []
                            )
                          }
                        />
                      </th>
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 pr-4">Merchant / Description</th>
                      <th className="py-2.5 pr-4">Category</th>
                      <th className="py-2.5 pr-4">Automation</th>
                      <th className="py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredTransactions.map((tx) => {
                      const checked = selectedTxIds.includes(tx.id);
                      return (
                        <tr key={tx.id} className="hover:bg-slate-900/50">
                          <td className="py-3 pr-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedTxIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== tx.id)
                                    : [...prev, tx.id]
                                )
                              }
                            />
                          </td>
                          <td className="whitespace-nowrap py-3 pr-4 text-slate-400">
                            {tx.date.slice(0, 10)}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="font-medium text-slate-200">
                              {tx.merchantName || tx.description}
                            </div>
                            {tx.merchantName && (
                              <div className="text-[11px] text-slate-500">{tx.description}</div>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] text-slate-300">
                              {tx.category}
                              {tx.aiCategorized && (
                                <Sparkles className="h-2.5 w-2.5 text-emerald-400" />
                              )}
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            {tx.isRecurring ? (
                              <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-300">
                                {tx.recurringInterval || "RECURRING"}
                              </span>
                            ) : tx.pending ? (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-300">
                                Pending
                              </span>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                          <td
                            className={`tabular-nums whitespace-nowrap py-3 text-right font-semibold ${
                              tx.type === "INCOME" ? "text-emerald-400" : "text-rose-400"
                            }`}
                          >
                            {tx.type === "INCOME" ? "+" : "-"}${tx.amount.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Groq AI Insights */}
        {activeTab === "insights" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0e1526] p-5">
              <div>
                <h3 className="text-base font-semibold text-slate-100">
                  Groq / Llama 3 Automated Spending Intelligence
                </h3>
                <p className="text-xs text-slate-400">
                  Analyzes transaction velocity, category outliers, and recurring burn rate
                </p>
              </div>
              <button
                type="button"
                disabled={generatingInsights}
                onClick={handleGenerateInsights}
                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {generatingInsights ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {generatingInsights ? "Running Groq Llama 3..." : "Generate Fresh AI Insights"}
              </button>
            </div>

            {overview.latestInsight ? (
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#0e1526] p-5 lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      Executive Summary ({overview.latestInsight.period})
                    </span>
                    <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[10px] text-slate-300">
                      {overview.latestInsight.modelUsed} · {overview.latestInsight.latencyMs}ms
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">
                    {overview.latestInsight.summary}
                  </p>

                  <div>
                    <h4 className="mb-2 text-xs font-semibold text-slate-300">Key Highlights</h4>
                    <ul className="space-y-2">
                      {overview.latestInsight.highlights.map((h, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 rounded-xl border border-slate-800/70 bg-slate-900/50 p-3 text-xs text-slate-300"
                        >
                          <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {overview.latestInsight.anomalies.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-xs font-semibold text-slate-300">
                        Detected Anomalies
                      </h4>
                      <div className="space-y-2">
                        {overview.latestInsight.anomalies.map((a, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs"
                          >
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                            <div>
                              <div className="font-semibold text-amber-200">
                                {a.title}{" "}
                                <span className="ml-1 uppercase text-[10px] text-amber-400">
                                  [{a.severity}]
                                </span>
                              </div>
                              <div className="mt-0.5 text-slate-300">{a.detail}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0e1526] p-5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                    Savings Recommendations
                  </h4>
                  {overview.latestInsight.recommendations.map((rec, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100">{rec.title}</span>
                        <span className="tabular-nums shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                          Save ~${rec.potentialMonthlySavings}/mo
                        </span>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-slate-400">{rec.action}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* TAB 3: Serverless Cron Workflows */}
        {activeTab === "workflows" && (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  id: "recurring-transactions",
                  title: "Recurring Transactions",
                  schedule: "Daily · 0 0 * * *",
                  desc: "Posts due subscriptions & payroll and advances nextRecurringDate.",
                },
                {
                  id: "plaid-sync",
                  title: "Plaid Cursor Sync",
                  schedule: "Every 4h · 0 */4 * * *",
                  desc: "Incremental /transactions/sync across connected Plaid items.",
                },
                {
                  id: "budget-alerts",
                  title: "Budget Threshold Alerts",
                  schedule: "Every 6h · 0 */6 * * *",
                  desc: "Notifies when monthly spend crosses 80% or 100% of limit.",
                },
                {
                  id: "monthly-insights",
                  title: "Monthly AI Digest",
                  schedule: "Monthly · 0 1 1 * *",
                  desc: "Generates scheduled Groq Llama 3 spending reports.",
                },
              ].map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0e1526] p-4"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-100">{job.title}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-indigo-400">
                      {job.schedule}
                    </div>
                    <p className="mt-2 text-xs text-slate-400">{job.desc}</p>
                  </div>
                  <button
                    type="button"
                    disabled={runningCronJob !== null}
                    onClick={() => handleRunCron(job.id)}
                    className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    {runningCronJob === job.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                    ) : (
                      <Zap className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                    Trigger Job Now
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0e1526] p-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-100">
                Cron Execution Audit Log
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Job</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Processed</th>
                      <th className="py-2 pr-4">Duration</th>
                      <th className="py-2 pr-4">Details</th>
                      <th className="py-2">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {cronLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 pr-4 font-mono text-slate-200">{log.jobName}</td>
                        <td className="py-2.5 pr-4">
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                            {log.status}
                          </span>
                        </td>
                        <td className="tabular-nums py-2.5 pr-4 text-slate-300">
                          {log.processedCount}
                        </td>
                        <td className="tabular-nums py-2.5 pr-4 text-slate-400">
                          {log.durationMs}ms
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-400">
                          {JSON.stringify(log.details)}
                        </td>
                        <td className="whitespace-nowrap py-2.5 text-slate-500">
                          {log.startedAt.slice(0, 19).replace("T", " ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      <ReceiptScannerModal
        open={showReceiptModal}
        onClose={() => setShowReceiptModal(false)}
        accounts={overview.accounts}
        activeAccountId={activeAccountId === "all" ? overview.accounts[0]?.id ?? null : activeAccountId}
        onSaved={refreshAll}
      />

      <PlaidConnectModal
        open={showPlaidModal}
        onClose={() => setShowPlaidModal(false)}
        onConnected={refreshAll}
      />

      {/* Add Transaction Modal */}
      {showAddTxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0e1526] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-100">Add Transaction</h3>
              <button onClick={() => setShowAddTxModal(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTransaction} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                {(["EXPENSE", "INCOME"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTxType(t)}
                    className={`rounded-xl py-2 font-semibold ${
                      txType === t
                        ? t === "EXPENSE"
                          ? "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/50"
                          : "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50"
                        : "bg-slate-900 text-slate-400"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <input
                type="number"
                step="0.01"
                required
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="Amount (USD)"
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-slate-100"
              />
              <input
                type="text"
                required
                value={txMerchant}
                onChange={(e) => setTxMerchant(e.target.value)}
                placeholder="Merchant (e.g., Whole Foods)"
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-slate-100"
              />
              <input
                type="text"
                value={txDescription}
                onChange={(e) => setTxDescription(e.target.value)}
                placeholder="Description"
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-slate-100"
              />
              <select
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-slate-100"
              >
                {FINANCE_CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={txRecurring}
                  onChange={(e) => setTxRecurring(e.target.checked)}
                />
                Recurring schedule (processed automatically by cron)
              </label>
              {txRecurring && (
                <select
                  value={txInterval}
                  onChange={(e) =>
                    setTxInterval(e.target.value as "MONTHLY" | "WEEKLY" | "DAILY" | "YEARLY")
                  }
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-slate-100"
                >
                  <option value="DAILY">Daily</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                  <option value="YEARLY">Yearly</option>
                </select>
              )}
              <button
                type="submit"
                disabled={submittingTx}
                className="w-full rounded-xl bg-emerald-500 py-2.5 font-semibold text-slate-950 hover:bg-emerald-400"
              >
                {submittingTx ? "Posting..." : "Save Transaction"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Account Modal */}
      {showAddAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0e1526] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-100">Create Financial Account</h3>
              <button onClick={() => setShowAddAccountModal(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAccount} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="Account Name (e.g., Business Checking)"
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-slate-100"
              />
              <select
                value={accType}
                onChange={(e) =>
                  setAccType(e.target.value as "CHECKING" | "SAVINGS" | "CREDIT" | "INVESTMENT")
                }
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-slate-100"
              >
                <option value="CHECKING">Checking</option>
                <option value="SAVINGS">Savings</option>
                <option value="CREDIT">Credit Card</option>
                <option value="INVESTMENT">Investment</option>
              </select>
              <input
                type="number"
                step="0.01"
                required
                value={accBalance}
                onChange={(e) => setAccBalance(e.target.value)}
                placeholder="Initial Balance"
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-slate-100"
              />
              <button
                type="submit"
                disabled={submittingAcc}
                className="w-full rounded-xl bg-emerald-500 py-2.5 font-semibold text-slate-950 hover:bg-emerald-400"
              >
                {submittingAcc ? "Creating..." : "Create Account"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
