import crypto from "crypto";
import { CATEGORY_COLOR_MAP } from "./categories";
import { invalidateUserCache } from "./cache";
import { encryptSecret, decryptSecret } from "./crypto";
import { DEMO_USER_ID, getDemoDb } from "./demo-store";
import {
  getPlaidClient,
  mapPlaidAccountType,
  mapPlaidPersonalFinanceCategory,
  SANDBOX_INSTITUTIONS,
} from "./plaid";
import { isDatabaseConfigured, prisma } from "./prisma";
import type {
  AccountDTO,
  AccountOverviewPayload,
  AiInsightDTO,
  BudgetDTO,
  CategoryBreakdownItem,
  CronLogDTO,
  DailySeriesPoint,
  NotificationDTO,
  ReceiptExtractionResult,
  StorageMode,
  TransactionDTO,
  UserDTO,
} from "./types";

export function getStorageMode(): StorageMode {
  return isDatabaseConfigured() ? "POSTGRES_PRISMA" : "LOCAL_DEMO";
}

function addInterval(baseDate: Date, interval?: string | null): Date {
  const next = new Date(baseDate);
  switch (interval) {
    case "DAILY":
      next.setUTCDate(next.getUTCDate() + 1);
      break;
    case "WEEKLY":
      next.setUTCDate(next.getUTCDate() + 7);
      break;
    case "YEARLY":
      next.setUTCFullYear(next.getUTCFullYear() + 1);
      break;
    case "MONTHLY":
    default:
      next.setUTCMonth(next.getUTCMonth() + 1);
      break;
  }
  return next;
}

function buildOverviewMetrics(params: {
  accounts: AccountDTO[];
  activeAccount: AccountDTO | null;
  transactions: TransactionDTO[];
  budget: BudgetDTO | null;
  latestInsight: AiInsightDTO | null;
  notifications: NotificationDTO[];
  storageMode: StorageMode;
}): AccountOverviewPayload {
  const { accounts, activeAccount, transactions, budget, latestInsight, notifications, storageMode } = params;

  const filteredTx = activeAccount
    ? transactions.filter((t) => t.accountId === activeAccount.id)
    : transactions;

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const monthlyTx = filteredTx.filter((t) => new Date(t.date) >= monthStart);
  const monthlyIncome = monthlyTx
    .filter((t) => t.type === "INCOME")
    .reduce((sum, t) => sum + t.amount, 0);
  const monthlyExpenses = monthlyTx
    .filter((t) => t.type === "EXPENSE")
    .reduce((sum, t) => sum + t.amount, 0);

  const netSavings = monthlyIncome - monthlyExpenses;
  const savingsRate = monthlyIncome > 0 ? Math.max(0, (netSavings / monthlyIncome) * 100) : 0;

  const recurringMonthlyTotal = filteredTx
    .filter((t) => t.isRecurring && t.type === "EXPENSE")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalBalance = accounts.reduce((sum, acc) => {
    return acc.type === "CREDIT" ? sum - acc.currentBalance : sum + acc.currentBalance;
  }, 0);

  // All-user monthly expenses for budget bar
  const allUserMonthlyExpenses = transactions
    .filter((t) => t.type === "EXPENSE" && new Date(t.date) >= monthStart)
    .reduce((sum, t) => sum + t.amount, 0);
  const budgetAmount = budget?.amount ?? 3800;
  const budgetUsedPercent =
    budgetAmount > 0 ? Math.min(999, (allUserMonthlyExpenses / budgetAmount) * 100) : 0;

  // Category breakdown on expenses
  const categoryTotals: Record<string, { amount: number; count: number }> = {};
  const expenseSource = monthlyTx.filter((t) => t.type === "EXPENSE");
  const totalCategoryExpense = expenseSource.reduce((s, t) => s + t.amount, 0);

  for (const tx of expenseSource) {
    if (!categoryTotals[tx.category]) {
      categoryTotals[tx.category] = { amount: 0, count: 0 };
    }
    categoryTotals[tx.category].amount += tx.amount;
    categoryTotals[tx.category].count += 1;
  }

  const categoryBreakdown: CategoryBreakdownItem[] = Object.entries(categoryTotals)
    .map(([category, info]) => ({
      category,
      amount: Number(info.amount.toFixed(2)),
      percentage:
        totalCategoryExpense > 0
          ? Number(((info.amount / totalCategoryExpense) * 100).toFixed(1))
          : 0,
      color: CATEGORY_COLOR_MAP[category] || "#64748b",
      count: info.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Daily series for the last 21 days
  const seriesMap = new Map<string, { income: number; expense: number }>();
  for (let i = 20; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    seriesMap.set(d.toISOString().slice(0, 10), { income: 0, expense: 0 });
  }
  for (const tx of filteredTx) {
    const key = tx.date.slice(0, 10);
    const point = seriesMap.get(key);
    if (point) {
      if (tx.type === "INCOME") point.income += tx.amount;
      else point.expense += tx.amount;
    }
  }
  const dailySeries: DailySeriesPoint[] = Array.from(seriesMap.entries()).map(([date, val]) => ({
    date,
    income: Number(val.income.toFixed(2)),
    expense: Number(val.expense.toFixed(2)),
  }));

  return {
    account: activeAccount,
    accounts,
    transactions: filteredTx,
    stats: {
      totalBalance: Number(totalBalance.toFixed(2)),
      monthlyIncome: Number(monthlyIncome.toFixed(2)),
      monthlyExpenses: Number(monthlyExpenses.toFixed(2)),
      netSavings: Number(netSavings.toFixed(2)),
      savingsRate: Number(savingsRate.toFixed(1)),
      recurringMonthlyTotal: Number(recurringMonthlyTotal.toFixed(2)),
      budgetAmount,
      budgetUsedPercent: Number(budgetUsedPercent.toFixed(1)),
    },
    categoryBreakdown,
    dailySeries,
    latestInsight,
    notifications,
    storageMode,
  };
}

export async function getUserById(userId: string): Promise<UserDTO | null> {
  if (!isDatabaseConfigured()) {
    const user = getDemoDb().users.find((u) => u.id === userId);
    return user ? { id: user.id, email: user.email, name: user.name, isDemo: user.isDemo } : null;
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, isDemo: true },
  });
  return user;
}

export async function getOrCreateDemoUser(): Promise<UserDTO> {
  if (!isDatabaseConfigured()) {
    const user = getDemoDb().users[0];
    return { id: user.id, email: user.email, name: user.name, isDemo: true };
  }

  let existing = await prisma.user.findUnique({
    where: { email: "demo@welth.ai" },
    select: { id: true, email: true, name: true, isDemo: true },
  });

  if (!existing) {
    const demoSeed = getDemoDb();
    existing = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email: "demo@welth.ai",
          name: "Alex Rivera",
          passwordHash: "$2a$10$demoPlaceholderHash000000000000000000000000000",
          isDemo: true,
        },
        select: { id: true, email: true, name: true, isDemo: true },
      });

      const accountIdMap = new Map<string, string>();
      for (const acc of demoSeed.accounts) {
        const createdAcc = await tx.account.create({
          data: {
            userId: createdUser.id,
            name: acc.name,
            officialName: acc.officialName,
            mask: acc.mask,
            type: acc.type,
            subtype: acc.subtype,
            currentBalance: acc.currentBalance,
            availableBalance: acc.availableBalance,
            currency: acc.currency,
            isDefault: acc.isDefault,
            color: acc.color,
          },
        });
        accountIdMap.set(acc.id, createdAcc.id);
      }

      for (const t of demoSeed.transactions) {
        const mappedAccId = accountIdMap.get(t.accountId);
        if (!mappedAccId) continue;
        await tx.transaction.create({
          data: {
            userId: createdUser.id,
            accountId: mappedAccId,
            amount: t.amount,
            type: t.type,
            category: t.category,
            merchantName: t.merchantName,
            description: t.description,
            date: new Date(t.date),
            pending: t.pending,
            isRecurring: t.isRecurring,
            recurringInterval: t.recurringInterval,
            nextRecurringDate: t.nextRecurringDate ? new Date(t.nextRecurringDate) : null,
            aiCategorized: t.aiCategorized,
            aiConfidence: t.aiConfidence,
          },
        });
      }

      await tx.budget.create({
        data: {
          userId: createdUser.id,
          amount: 3800,
          alertThreshold: 0.8,
        },
      });

      return createdUser;
    });
  }

  return existing;
}

export async function authenticateOrRegisterUser(params: {
  mode: "login" | "register";
  email: string;
  password: string;
  name?: string;
}): Promise<{ user: UserDTO & { passwordHash: string } } | { error: string }> {
  const email = params.email.trim().toLowerCase();

  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    const existing = db.users.find((u) => u.email.toLowerCase() === email);
    if (params.mode === "login") {
      if (!existing) return { error: "Account not found. Try Demo Login or register." };
      return { user: existing };
    }
    if (existing) return { error: "An account with this email already exists." };

    const { hashPassword } = await import("./auth");
    const passwordHash = await hashPassword(params.password);
    const newUser = {
      id: `user-${crypto.randomUUID().slice(0, 8)}`,
      email,
      name: params.name?.trim() || email.split("@")[0],
      isDemo: false,
      passwordHash,
    };
    db.users.push(newUser);
    db.accounts.push({
      id: `acc-${crypto.randomUUID().slice(0, 8)}`,
      userId: newUser.id,
      name: "Primary Checking",
      mask: "1001",
      type: "CHECKING",
      subtype: "checking",
      currentBalance: 5000,
      availableBalance: 5000,
      currency: "USD",
      isDefault: true,
      color: "#10b981",
      institutionName: "Welth Bank",
    });
    return { user: newUser };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (params.mode === "login") {
    if (!existing) return { error: "Invalid email or password." };
    return { user: existing };
  }

  if (existing) return { error: "An account with this email already exists." };
  const { hashPassword } = await import("./auth");
  const passwordHash = await hashPassword(params.password);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        name: params.name?.trim() || email.split("@")[0],
        passwordHash,
        isDemo: false,
      },
    });
    await tx.account.create({
      data: {
        userId: user.id,
        name: "Primary Checking",
        mask: "1001",
        type: "CHECKING",
        subtype: "checking",
        currentBalance: 5000,
        availableBalance: 5000,
        currency: "USD",
        isDefault: true,
        color: "#10b981",
      },
    });
    await tx.budget.create({
      data: {
        userId: user.id,
        amount: 3000,
        alertThreshold: 0.8,
      },
    });
    return user;
  });

  return { user: created };
}

export async function getAccountOverviewUncached(
  userId: string,
  accountId?: string | null
): Promise<AccountOverviewPayload> {
  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    const accounts = db.accounts.filter((a) => a.userId === userId);
    const activeAccount =
      accountId && accountId !== "all"
        ? accounts.find((a) => a.id === accountId) ?? accounts.find((a) => a.isDefault) ?? accounts[0] ?? null
        : accountId === "all"
          ? null
          : accounts.find((a) => a.isDefault) ?? accounts[0] ?? null;

    const transactions = db.transactions
      .filter((t) => t.userId === userId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const budget = db.budgets.find((b) => b.userId === userId) ?? null;
    const latestInsight =
      db.insights
        .filter((i) => i.userId === userId && (!activeAccount || !i.accountId || i.accountId === activeAccount.id))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] ?? null;
    const notifications = db.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 12);

    return buildOverviewMetrics({
      accounts,
      activeAccount,
      transactions,
      budget,
      latestInsight,
      notifications,
      storageMode: "LOCAL_DEMO",
    });
  }

  const [rawAccounts, rawTransactions, rawBudget, rawInsight, rawNotifications] = await Promise.all([
    prisma.account.findMany({
      where: { userId },
      include: { plaidItem: { select: { institutionName: true, lastSyncedAt: true } } },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    }),
    prisma.transaction.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 250,
    }),
    prisma.budget.findUnique({ where: { userId } }),
    prisma.aiInsight.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const accounts: AccountDTO[] = rawAccounts.map((a) => ({
    id: a.id,
    userId: a.userId,
    plaidItemId: a.plaidItemId,
    plaidAccountId: a.plaidAccountId,
    name: a.name,
    officialName: a.officialName,
    mask: a.mask,
    type: a.type,
    subtype: a.subtype,
    currentBalance: a.currentBalance,
    availableBalance: a.availableBalance,
    currency: a.currency,
    isDefault: a.isDefault,
    color: a.color,
    institutionName: a.plaidItem?.institutionName ?? null,
    lastSyncedAt: a.plaidItem?.lastSyncedAt?.toISOString() ?? null,
  }));

  const activeAccount =
    accountId && accountId !== "all"
      ? accounts.find((a) => a.id === accountId) ?? accounts.find((a) => a.isDefault) ?? accounts[0] ?? null
      : accountId === "all"
        ? null
        : accounts.find((a) => a.isDefault) ?? accounts[0] ?? null;

  const transactions: TransactionDTO[] = rawTransactions.map((t) => ({
    id: t.id,
    userId: t.userId,
    accountId: t.accountId,
    plaidTransactionId: t.plaidTransactionId,
    amount: t.amount,
    type: t.type,
    category: t.category,
    merchantName: t.merchantName,
    description: t.description,
    date: t.date.toISOString(),
    pending: t.pending,
    isRecurring: t.isRecurring,
    recurringInterval: t.recurringInterval,
    nextRecurringDate: t.nextRecurringDate?.toISOString() ?? null,
    receiptUrl: t.receiptUrl,
    aiCategorized: t.aiCategorized,
    aiConfidence: t.aiConfidence,
  }));

  const budget: BudgetDTO | null = rawBudget
    ? {
        id: rawBudget.id,
        userId: rawBudget.userId,
        amount: rawBudget.amount,
        alertThreshold: rawBudget.alertThreshold,
        lastAlertSentAt: rawBudget.lastAlertSentAt?.toISOString() ?? null,
        lastAlertLevel: rawBudget.lastAlertLevel,
      }
    : null;

  const latestInsight: AiInsightDTO | null = rawInsight
    ? {
        id: rawInsight.id,
        userId: rawInsight.userId,
        accountId: rawInsight.accountId,
        period: rawInsight.period,
        summary: rawInsight.summary,
        highlights: rawInsight.highlights as string[],
        anomalies: rawInsight.anomalies as AiInsightDTO["anomalies"],
        recommendations: rawInsight.recommendations as AiInsightDTO["recommendations"],
        modelUsed: rawInsight.modelUsed,
        latencyMs: rawInsight.latencyMs,
        createdAt: rawInsight.createdAt.toISOString(),
      }
    : null;

  const notifications: NotificationDTO[] = rawNotifications.map((n) => ({
    id: n.id,
    userId: n.userId,
    type: n.type,
    title: n.title,
    message: n.message,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
  }));

  return buildOverviewMetrics({
    accounts,
    activeAccount,
    transactions,
    budget,
    latestInsight,
    notifications,
    storageMode: "POSTGRES_PRISMA",
  });
}

export async function createAccountRecord(
  userId: string,
  input: {
    name: string;
    type: "CHECKING" | "SAVINGS" | "CREDIT" | "INVESTMENT";
    currentBalance: number;
    color?: string;
    isDefault?: boolean;
  }
): Promise<AccountDTO> {
  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    if (input.isDefault) {
      for (const a of db.accounts) {
        if (a.userId === userId) a.isDefault = false;
      }
    }
    const created: AccountDTO = {
      id: `acc-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      name: input.name.trim(),
      mask: String(Math.floor(1000 + Math.random() * 9000)),
      type: input.type,
      subtype: input.type.toLowerCase(),
      currentBalance: input.currentBalance,
      availableBalance: input.currentBalance,
      currency: "USD",
      isDefault: Boolean(input.isDefault),
      color: input.color || "#10b981",
      institutionName: "Manual Account",
    };
    db.accounts.push(created);
    await invalidateUserCache(userId);
    return created;
  }

  const created = await prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.account.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    }
    return tx.account.create({
      data: {
        userId,
        name: input.name.trim(),
        mask: String(Math.floor(1000 + Math.random() * 9000)),
        type: input.type,
        subtype: input.type.toLowerCase(),
        currentBalance: input.currentBalance,
        availableBalance: input.currentBalance,
        isDefault: Boolean(input.isDefault),
        color: input.color || "#10b981",
      },
    });
  });

  await invalidateUserCache(userId);
  return {
    id: created.id,
    userId: created.userId,
    name: created.name,
    mask: created.mask,
    type: created.type,
    subtype: created.subtype,
    currentBalance: created.currentBalance,
    availableBalance: created.availableBalance,
    currency: created.currency,
    isDefault: created.isDefault,
    color: created.color,
  };
}

export async function setDefaultAccountRecord(userId: string, accountId: string): Promise<void> {
  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    for (const a of db.accounts) {
      if (a.userId === userId) {
        a.isDefault = a.id === accountId;
      }
    }
    await invalidateUserCache(userId);
    return;
  }

  await prisma.$transaction([
    prisma.account.updateMany({ where: { userId }, data: { isDefault: false } }),
    prisma.account.updateMany({ where: { id: accountId, userId }, data: { isDefault: true } }),
  ]);
  await invalidateUserCache(userId);
}

export async function createTransactionRecord(
  userId: string,
  input: {
    accountId: string;
    amount: number;
    type: "INCOME" | "EXPENSE";
    category: string;
    merchantName?: string;
    description: string;
    date: string;
    isRecurring?: boolean;
    recurringInterval?: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | null;
    aiCategorized?: boolean;
    aiConfidence?: number | null;
  }
): Promise<TransactionDTO> {
  const txDate = new Date(input.date);
  const nextRecurringDate =
    input.isRecurring && input.recurringInterval
      ? addInterval(txDate, input.recurringInterval)
      : null;

  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    const account = db.accounts.find((a) => a.id === input.accountId && a.userId === userId);
    if (!account) throw new Error("Account not found");

    const delta =
      account.type === "CREDIT"
        ? input.type === "EXPENSE"
          ? input.amount
          : -input.amount
        : input.type === "INCOME"
          ? input.amount
          : -input.amount;
    account.currentBalance = Number((account.currentBalance + delta).toFixed(2));

    const created: TransactionDTO = {
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      accountId: input.accountId,
      amount: Number(input.amount.toFixed(2)),
      type: input.type,
      category: input.category,
      merchantName: input.merchantName || null,
      description: input.description,
      date: txDate.toISOString(),
      pending: false,
      isRecurring: Boolean(input.isRecurring),
      recurringInterval: input.recurringInterval ?? null,
      nextRecurringDate: nextRecurringDate?.toISOString() ?? null,
      aiCategorized: Boolean(input.aiCategorized),
      aiConfidence: input.aiConfidence ?? null,
    };
    db.transactions.unshift(created);
    await invalidateUserCache(userId, input.accountId);
    return created;
  }

  const created = await prisma.$transaction(async (tx) => {
    const account = await tx.account.findFirst({
      where: { id: input.accountId, userId },
    });
    if (!account) throw new Error("Account not found");

    const delta =
      account.type === "CREDIT"
        ? input.type === "EXPENSE"
          ? input.amount
          : -input.amount
        : input.type === "INCOME"
          ? input.amount
          : -input.amount;

    await tx.account.update({
      where: { id: account.id },
      data: { currentBalance: { increment: delta } },
    });

    return tx.transaction.create({
      data: {
        userId,
        accountId: account.id,
        amount: Number(input.amount.toFixed(2)),
        type: input.type,
        category: input.category,
        merchantName: input.merchantName || null,
        description: input.description,
        date: txDate,
        pending: false,
        isRecurring: Boolean(input.isRecurring),
        recurringInterval: input.recurringInterval ?? null,
        nextRecurringDate,
        aiCategorized: Boolean(input.aiCategorized),
        aiConfidence: input.aiConfidence ?? null,
      },
    });
  });

  await invalidateUserCache(userId, input.accountId);
  return {
    id: created.id,
    userId: created.userId,
    accountId: created.accountId,
    amount: created.amount,
    type: created.type,
    category: created.category,
    merchantName: created.merchantName,
    description: created.description,
    date: created.date.toISOString(),
    pending: created.pending,
    isRecurring: created.isRecurring,
    recurringInterval: created.recurringInterval,
    nextRecurringDate: created.nextRecurringDate?.toISOString() ?? null,
    aiCategorized: created.aiCategorized,
    aiConfidence: created.aiConfidence,
  };
}

export async function deleteTransactionsRecord(userId: string, ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;

  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    let removed = 0;
    const toRemove = db.transactions.filter((t) => t.userId === userId && ids.includes(t.id));
    for (const tx of toRemove) {
      const account = db.accounts.find((a) => a.id === tx.accountId);
      if (account) {
        const reverseDelta =
          account.type === "CREDIT"
            ? tx.type === "EXPENSE"
              ? -tx.amount
              : tx.amount
            : tx.type === "INCOME"
              ? -tx.amount
              : tx.amount;
        account.currentBalance = Number((account.currentBalance + reverseDelta).toFixed(2));
      }
      removed++;
    }
    db.transactions = db.transactions.filter((t) => !(t.userId === userId && ids.includes(t.id)));
    await invalidateUserCache(userId);
    return removed;
  }

  const deletedCount = await prisma.$transaction(async (tx) => {
    const rows = await tx.transaction.findMany({
      where: { userId, id: { in: ids } },
      include: { account: { select: { id: true, type: true } } },
    });

    for (const row of rows) {
      const reverseDelta =
        row.account.type === "CREDIT"
          ? row.type === "EXPENSE"
            ? -row.amount
            : row.amount
          : row.type === "INCOME"
            ? -row.amount
            : row.amount;
      await tx.account.update({
        where: { id: row.accountId },
        data: { currentBalance: { increment: reverseDelta } },
      });
    }

    const res = await tx.transaction.deleteMany({
      where: { userId, id: { in: ids } },
    });
    return res.count;
  });

  await invalidateUserCache(userId);
  return deletedCount;
}

export async function updateBudgetRecord(
  userId: string,
  amount: number,
  alertThreshold = 0.8
): Promise<BudgetDTO> {
  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    let budget = db.budgets.find((b) => b.userId === userId);
    if (!budget) {
      budget = {
        id: `budget-${crypto.randomUUID().slice(0, 6)}`,
        userId,
        amount,
        alertThreshold,
      };
      db.budgets.push(budget);
    } else {
      budget.amount = amount;
      budget.alertThreshold = alertThreshold;
    }
    await invalidateUserCache(userId);
    return budget;
  }

  const saved = await prisma.budget.upsert({
    where: { userId },
    create: { userId, amount, alertThreshold },
    update: { amount, alertThreshold },
  });
  await invalidateUserCache(userId);
  return {
    id: saved.id,
    userId: saved.userId,
    amount: saved.amount,
    alertThreshold: saved.alertThreshold,
    lastAlertSentAt: saved.lastAlertSentAt?.toISOString() ?? null,
    lastAlertLevel: saved.lastAlertLevel,
  };
}

export async function saveReceiptScanRecord(
  userId: string,
  fileName: string,
  extraction: ReceiptExtractionResult,
  transactionId?: string | null
): Promise<void> {
  if (!isDatabaseConfigured()) return;
  await prisma.receiptScan.create({
    data: {
      userId,
      transactionId: transactionId ?? null,
      fileName,
      rawOcrText: extraction.rawText,
      extractedJson: extraction as unknown as object,
      ocrEngine: extraction.ocrEngine,
      llmModel: extraction.llmModel,
      confidence: extraction.confidence,
      latencyMs: extraction.latencyMs,
    },
  });
}

export async function saveAiInsightRecord(
  userId: string,
  accountId: string | null,
  insight: Omit<AiInsightDTO, "id" | "userId" | "accountId" | "period" | "createdAt">
): Promise<AiInsightDTO> {
  const period = new Date().toISOString().slice(0, 7);

  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    const record: AiInsightDTO = {
      id: `insight-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      accountId,
      period,
      ...insight,
      createdAt: new Date().toISOString(),
    };
    db.insights.unshift(record);
    await invalidateUserCache(userId);
    return record;
  }

  const created = await prisma.aiInsight.create({
    data: {
      userId,
      accountId,
      period,
      summary: insight.summary,
      highlights: insight.highlights,
      anomalies: insight.anomalies,
      recommendations: insight.recommendations,
      modelUsed: insight.modelUsed,
      latencyMs: insight.latencyMs,
    },
  });

  await invalidateUserCache(userId);
  return {
    id: created.id,
    userId: created.userId,
    accountId: created.accountId,
    period: created.period,
    summary: created.summary,
    highlights: created.highlights as string[],
    anomalies: created.anomalies as AiInsightDTO["anomalies"],
    recommendations: created.recommendations as AiInsightDTO["recommendations"],
    modelUsed: created.modelUsed,
    latencyMs: created.latencyMs,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function linkPlaidInstitution(params: {
  userId: string;
  publicToken?: string;
  institutionId?: string;
  institutionName?: string;
}): Promise<{ accountsAdded: number; transactionsSynced: number; institutionName: string }> {
  const plaidClient = getPlaidClient();

  if (plaidClient && params.publicToken && !params.publicToken.startsWith("public-sandbox-sim")) {
    const exchange = await plaidClient.itemPublicTokenExchange({
      public_token: params.publicToken,
    });
    const accessToken = exchange.data.access_token;
    const itemId = exchange.data.item_id;
    const accountsRes = await plaidClient.accountsGet({ access_token: accessToken });
    const instName = params.institutionName || "Linked Plaid Bank";

    if (isDatabaseConfigured()) {
      const plaidItem = await prisma.plaidItem.create({
        data: {
          userId: params.userId,
          itemId,
          accessTokenEncrypted: encryptSecret(accessToken),
          institutionId: params.institutionId ?? null,
          institutionName: instName,
          lastSyncedAt: new Date(),
        },
      });

      for (const acc of accountsRes.data.accounts) {
        await prisma.account.upsert({
          where: { plaidAccountId: acc.account_id },
          create: {
            userId: params.userId,
            plaidItemId: plaidItem.id,
            plaidAccountId: acc.account_id,
            name: acc.name,
            officialName: acc.official_name,
            mask: acc.mask,
            type: mapPlaidAccountType(acc.type),
            subtype: acc.subtype ?? null,
            currentBalance: acc.balances.current ?? 0,
            availableBalance: acc.balances.available,
            currency: acc.balances.iso_currency_code ?? "USD",
            color: "#0ea5e9",
          },
          update: {
            currentBalance: acc.balances.current ?? 0,
            availableBalance: acc.balances.available,
          },
        });
      }

      const synced = await syncPlaidItemById(plaidItem.id);
      await invalidateUserCache(params.userId);
      return {
        accountsAdded: accountsRes.data.accounts.length,
        transactionsSynced: synced,
        institutionName: instName,
      };
    }
  }

  // Sandbox Institution Simulator (works immediately without Plaid credentials)
  const template =
    SANDBOX_INSTITUTIONS.find((i) => i.institutionId === params.institutionId) ||
    SANDBOX_INSTITUTIONS[0];
  const nowIso = new Date().toISOString();

  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    const itemId = `item_sim_${crypto.randomUUID().slice(0, 8)}`;
    const plaidItemId = `plaid-item-${crypto.randomUUID().slice(0, 6)}`;
    db.plaidItems.push({
      id: plaidItemId,
      userId: params.userId,
      itemId,
      institutionName: template.institutionName,
      cursor: `cursor_${Date.now()}`,
      status: "ACTIVE",
      lastSyncedAt: nowIso,
    });

    const createdAccounts: AccountDTO[] = [];
    for (const acc of template.accounts) {
      const account: AccountDTO = {
        id: `acc-${crypto.randomUUID().slice(0, 8)}`,
        userId: params.userId,
        plaidItemId,
        plaidAccountId: `plaid_sim_${crypto.randomUUID().slice(0, 8)}`,
        name: acc.name,
        officialName: `${acc.name} (Plaid Sandbox)`,
        mask: acc.mask,
        type: acc.type,
        subtype: acc.subtype,
        currentBalance: acc.currentBalance,
        availableBalance: acc.currentBalance,
        currency: "USD",
        isDefault: false,
        color: acc.color,
        institutionName: template.institutionName,
        lastSyncedAt: nowIso,
      };
      db.accounts.push(account);
      createdAccounts.push(account);
    }

    const targetAccountId = createdAccounts[0].id;
    let txCount = 0;
    for (const tx of template.sampleTransactions) {
      db.transactions.unshift({
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        userId: params.userId,
        accountId: targetAccountId,
        plaidTransactionId: `plaid_tx_${crypto.randomUUID().slice(0, 8)}`,
        amount: tx.amount,
        type: tx.type,
        category: tx.category,
        merchantName: tx.merchantName,
        description: tx.description,
        date: nowIso,
        pending: false,
        isRecurring: false,
        aiCategorized: true,
        aiConfidence: 0.96,
      });
      txCount++;
    }

    db.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId: params.userId,
      type: "PLAID_SYNC",
      title: `Connected ${template.institutionName}`,
      message: `Linked ${createdAccounts.length} account(s) and imported ${txCount} transactions via Plaid Sandbox.`,
      read: false,
      createdAt: nowIso,
    });

    await invalidateUserCache(params.userId);
    return {
      accountsAdded: createdAccounts.length,
      transactionsSynced: txCount,
      institutionName: template.institutionName,
    };
  }

  // Persist simulated sandbox institution into PostgreSQL if DATABASE_URL is configured without Plaid keys
  const createdCount = await prisma.$transaction(async (tx) => {
    const plaidItem = await tx.plaidItem.create({
      data: {
        userId: params.userId,
        itemId: `item_sim_${crypto.randomUUID().slice(0, 8)}`,
        accessTokenEncrypted: encryptSecret(`access-sandbox-sim-${Date.now()}`),
        institutionId: template.institutionId,
        institutionName: template.institutionName,
        cursor: `cursor_${Date.now()}`,
        lastSyncedAt: new Date(),
      },
    });

    let firstAccountId = "";
    for (const acc of template.accounts) {
      const createdAcc = await tx.account.create({
        data: {
          userId: params.userId,
          plaidItemId: plaidItem.id,
          name: acc.name,
          officialName: `${acc.name} (Plaid Sandbox)`,
          mask: acc.mask,
          type: acc.type,
          subtype: acc.subtype,
          currentBalance: acc.currentBalance,
          availableBalance: acc.currentBalance,
          color: acc.color,
        },
      });
      if (!firstAccountId) firstAccountId = createdAcc.id;
    }

    for (const sample of template.sampleTransactions) {
      await tx.transaction.create({
        data: {
          userId: params.userId,
          accountId: firstAccountId,
          amount: sample.amount,
          type: sample.type,
          category: sample.category,
          merchantName: sample.merchantName,
          description: sample.description,
          date: new Date(),
          aiCategorized: true,
          aiConfidence: 0.96,
        },
      });
    }

    await tx.notification.create({
      data: {
        userId: params.userId,
        type: "PLAID_SYNC",
        title: `Connected ${template.institutionName}`,
        message: `Imported ${template.sampleTransactions.length} transactions via Plaid Sandbox.`,
      },
    });

    return template.sampleTransactions.length;
  });

  await invalidateUserCache(params.userId);
  return {
    accountsAdded: template.accounts.length,
    transactionsSynced: createdCount,
    institutionName: template.institutionName,
  };
}

export async function syncPlaidItemById(plaidItemDbId: string): Promise<number> {
  const plaidClient = getPlaidClient();
  if (!plaidClient || !isDatabaseConfigured()) return 0;

  const item = await prisma.plaidItem.findUnique({
    where: { id: plaidItemDbId },
    include: { accounts: true },
  });
  if (!item) return 0;

  const accessToken = decryptSecret(item.accessTokenEncrypted);
  if (accessToken.startsWith("access-sandbox-sim-")) {
    return 0;
  }

  let cursor = item.cursor ?? undefined;
  let hasMore = true;
  let syncedCount = 0;

  while (hasMore) {
    const res = await plaidClient.transactionsSync({
      access_token: accessToken,
      cursor,
    });

    for (const added of res.data.added) {
      const targetAccount =
        item.accounts.find((a) => a.plaidAccountId === added.account_id) || item.accounts[0];
      if (!targetAccount) continue;

      const isIncome = added.amount < 0;
      await prisma.transaction.upsert({
        where: { plaidTransactionId: added.transaction_id },
        create: {
          userId: item.userId,
          accountId: targetAccount.id,
          plaidTransactionId: added.transaction_id,
          amount: Math.abs(added.amount),
          type: isIncome ? "INCOME" : "EXPENSE",
          category: mapPlaidPersonalFinanceCategory(added.personal_finance_category?.primary),
          merchantName: added.merchant_name ?? null,
          description: added.name,
          date: new Date(added.date),
          pending: added.pending,
          aiCategorized: false,
        },
        update: {
          amount: Math.abs(added.amount),
          pending: added.pending,
          description: added.name,
        },
      });
      syncedCount++;
    }

    for (const removed of res.data.removed) {
      if (removed.transaction_id) {
        await prisma.transaction.deleteMany({
          where: { plaidTransactionId: removed.transaction_id },
        });
      }
    }

    cursor = res.data.next_cursor;
    hasMore = res.data.has_more;
  }

  await prisma.plaidItem.update({
    where: { id: item.id },
    data: { cursor, lastSyncedAt: new Date() },
  });

  await invalidateUserCache(item.userId);
  return syncedCount;
}

export async function syncAllPlaidForUser(userId: string): Promise<{ syncedCount: number }> {
  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    const now = new Date().toISOString();
    const userAccount = db.accounts.find((a) => a.userId === userId);
    let syncedCount = 0;

    for (const item of db.plaidItems.filter((p) => p.userId === userId)) {
      item.lastSyncedAt = now;
      item.cursor = `cursor_${Date.now()}`;
    }

    if (userAccount) {
      const merchants = [
        { merchant: "Sweetgreen", desc: "Harvest Bowl Lunch", amount: 17.85, cat: "Food & Dining" },
        { merchant: "Trader Joe's", desc: "Evening Grocery Run", amount: 43.2, cat: "Groceries" },
        { merchant: "Uber Trip", desc: "Midtown Commute", amount: 21.5, cat: "Transportation" },
      ];
      const pick = merchants[Math.floor(Math.random() * merchants.length)];
      db.transactions.unshift({
        id: `tx-sync-${crypto.randomUUID().slice(0, 6)}`,
        userId,
        accountId: userAccount.id,
        plaidTransactionId: `plaid_sync_${Date.now()}`,
        amount: pick.amount,
        type: "EXPENSE",
        category: pick.cat,
        merchantName: pick.merchant,
        description: `${pick.desc} (Plaid Sync)`,
        date: now,
        pending: false,
        isRecurring: false,
        aiCategorized: true,
        aiConfidence: 0.96,
      });
      const delta = userAccount.type === "CREDIT" ? pick.amount : -pick.amount;
      userAccount.currentBalance = Number((userAccount.currentBalance + delta).toFixed(2));
      syncedCount = 1;
    }

    await invalidateUserCache(userId);
    return { syncedCount };
  }

  const items = await prisma.plaidItem.findMany({ where: { userId, status: "ACTIVE" } });
  let total = 0;
  for (const item of items) {
    total += await syncPlaidItemById(item.id);
  }
  await invalidateUserCache(userId);
  return { syncedCount: total };
}

export async function markNotificationsReadRecord(userId: string): Promise<void> {
  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    for (const n of db.notifications) {
      if (n.userId === userId) n.read = true;
    }
    await invalidateUserCache(userId);
    return;
  }

  await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  });
  await invalidateUserCache(userId);
}

export async function getCronLogsRecord(): Promise<CronLogDTO[]> {
  if (!isDatabaseConfigured()) {
    return [...getDemoDb().cronLogs].sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
  }

  const rows = await prisma.cronExecutionLog.findMany({
    orderBy: { startedAt: "desc" },
    take: 25,
  });

  return rows.map((r) => ({
    id: r.id,
    jobName: r.jobName,
    status: r.status,
    processedCount: r.processedCount,
    details: (r.details as Record<string, unknown> | null) ?? null,
    durationMs: r.durationMs,
    startedAt: r.startedAt.toISOString(),
    completedAt: r.completedAt.toISOString(),
  }));
}

export { DEMO_USER_ID, addInterval };
