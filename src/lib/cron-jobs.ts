import crypto from "crypto";
import { generateSpendingInsights } from "./ai";
import { invalidateUserCache } from "./cache";
import { getDemoDb } from "./demo-store";
import { isDatabaseConfigured, prisma } from "./prisma";
import { addInterval, saveAiInsightRecord, syncPlaidItemById } from "./store";

export interface CronRunResult {
  jobName: string;
  status: "SUCCESS" | "FAILED";
  processedCount: number;
  details: Record<string, unknown>;
  durationMs: number;
}

async function logCronExecution(result: CronRunResult, startedAt: Date): Promise<void> {
  const completedAt = new Date();
  if (!isDatabaseConfigured()) {
    getDemoDb().cronLogs.unshift({
      id: `cron-${crypto.randomUUID().slice(0, 8)}`,
      jobName: result.jobName,
      status: result.status,
      processedCount: result.processedCount,
      details: result.details,
      durationMs: result.durationMs,
      startedAt: startedAt.toISOString(),
      completedAt: completedAt.toISOString(),
    });
    return;
  }

  await prisma.cronExecutionLog.create({
    data: {
      jobName: result.jobName,
      status: result.status,
      processedCount: result.processedCount,
      details: result.details as object,
      durationMs: result.durationMs,
      startedAt,
      completedAt,
    },
  });
}

export async function runRecurringTransactionsJob(): Promise<CronRunResult> {
  const startedAt = new Date();
  const t0 = performance.now();
  let processedCount = 0;
  const affectedUsers = new Set<string>();

  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    const now = new Date();
    const due = db.transactions.filter(
      (t) =>
        t.isRecurring &&
        t.nextRecurringDate &&
        new Date(t.nextRecurringDate).getTime() <= now.getTime()
    );

    for (const template of due) {
      const account = db.accounts.find((a) => a.id === template.accountId);
      if (account) {
        const delta =
          account.type === "CREDIT"
            ? template.type === "EXPENSE"
              ? template.amount
              : -template.amount
            : template.type === "INCOME"
              ? template.amount
              : -template.amount;
        account.currentBalance = Number((account.currentBalance + delta).toFixed(2));
      }

      db.transactions.unshift({
        id: `tx-rec-${crypto.randomUUID().slice(0, 6)}`,
        userId: template.userId,
        accountId: template.accountId,
        amount: template.amount,
        type: template.type,
        category: template.category,
        merchantName: template.merchantName,
        description: `${template.description} (Auto-Recurring)`,
        date: now.toISOString(),
        pending: false,
        isRecurring: false,
        aiCategorized: template.aiCategorized,
        aiConfidence: template.aiConfidence,
      });

      template.nextRecurringDate = addInterval(now, template.recurringInterval).toISOString();
      affectedUsers.add(template.userId);
      processedCount++;

      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 6)}`,
        userId: template.userId,
        type: "RECURRING_PROCESSED",
        title: "Recurring Transaction Posted",
        message: `Processed ${template.merchantName || template.description} ($${template.amount.toFixed(2)}).`,
        read: false,
        createdAt: now.toISOString(),
      });
    }

    for (const uid of affectedUsers) {
      await invalidateUserCache(uid);
    }

    const res: CronRunResult = {
      jobName: "recurring-transactions",
      status: "SUCCESS",
      processedCount,
      details: { dueFound: due.length, usersUpdated: affectedUsers.size },
      durationMs: Math.max(1, Math.round(performance.now() - t0)),
    };
    await logCronExecution(res, startedAt);
    return res;
  }

  const now = new Date();
  const dueTransactions = await prisma.transaction.findMany({
    where: {
      isRecurring: true,
      nextRecurringDate: { lte: now },
    },
    include: { account: { select: { id: true, type: true } } },
  });

  for (const template of dueTransactions) {
    await prisma.$transaction(async (tx) => {
      const delta =
        template.account.type === "CREDIT"
          ? template.type === "EXPENSE"
            ? template.amount
            : -template.amount
          : template.type === "INCOME"
            ? template.amount
            : -template.amount;

      await tx.account.update({
        where: { id: template.accountId },
        data: { currentBalance: { increment: delta } },
      });

      await tx.transaction.create({
        data: {
          userId: template.userId,
          accountId: template.accountId,
          amount: template.amount,
          type: template.type,
          category: template.category,
          merchantName: template.merchantName,
          description: `${template.description} (Auto-Recurring)`,
          date: now,
          isRecurring: false,
          aiCategorized: template.aiCategorized,
          aiConfidence: template.aiConfidence,
        },
      });

      await tx.transaction.update({
        where: { id: template.id },
        data: {
          lastProcessedDate: now,
          nextRecurringDate: addInterval(now, template.recurringInterval),
        },
      });

      await tx.notification.create({
        data: {
          userId: template.userId,
          type: "RECURRING_PROCESSED",
          title: "Recurring Transaction Posted",
          message: `Processed ${template.merchantName || template.description} ($${template.amount.toFixed(2)}).`,
        },
      });
    });

    affectedUsers.add(template.userId);
    processedCount++;
  }

  for (const uid of affectedUsers) {
    await invalidateUserCache(uid);
  }

  const res: CronRunResult = {
    jobName: "recurring-transactions",
    status: "SUCCESS",
    processedCount,
    details: { dueFound: dueTransactions.length, usersUpdated: affectedUsers.size },
    durationMs: Math.max(1, Math.round(performance.now() - t0)),
  };
  await logCronExecution(res, startedAt);
  return res;
}

export async function runBudgetAlertsJob(): Promise<CronRunResult> {
  const startedAt = new Date();
  const t0 = performance.now();
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  let alertsSent = 0;

  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    for (const budget of db.budgets) {
      const monthSpend = db.transactions
        .filter(
          (t) =>
            t.userId === budget.userId &&
            t.type === "EXPENSE" &&
            new Date(t.date) >= monthStart
        )
        .reduce((s, t) => s + t.amount, 0);

      const ratio = budget.amount > 0 ? monthSpend / budget.amount : 0;
      const level = ratio >= 1 ? "EXCEEDED_100" : ratio >= budget.alertThreshold ? "WARNING_80" : null;

      if (level && budget.lastAlertLevel !== level) {
        budget.lastAlertLevel = level;
        budget.lastAlertSentAt = now.toISOString();
        db.notifications.unshift({
          id: `notif-${crypto.randomUUID().slice(0, 6)}`,
          userId: budget.userId,
          type: "BUDGET_ALERT",
          title: level === "EXCEEDED_100" ? "Monthly Budget Exceeded" : "Budget Threshold Reached",
          message: `You have used ${(ratio * 100).toFixed(1)}% ($${monthSpend.toFixed(2)} / $${budget.amount.toFixed(0)}) of your monthly budget.`,
          read: false,
          createdAt: now.toISOString(),
        });
        alertsSent++;
        await invalidateUserCache(budget.userId);
      }
    }

    const res: CronRunResult = {
      jobName: "budget-alerts",
      status: "SUCCESS",
      processedCount: db.budgets.length,
      details: { alertsTriggered: alertsSent },
      durationMs: Math.max(1, Math.round(performance.now() - t0)),
    };
    await logCronExecution(res, startedAt);
    return res;
  }

  const budgets = await prisma.budget.findMany();
  for (const budget of budgets) {
    const agg = await prisma.transaction.aggregate({
      where: {
        userId: budget.userId,
        type: "EXPENSE",
        date: { gte: monthStart },
      },
      _sum: { amount: true },
    });

    const monthSpend = agg._sum.amount ?? 0;
    const ratio = budget.amount > 0 ? monthSpend / budget.amount : 0;
    const level = ratio >= 1 ? "EXCEEDED_100" : ratio >= budget.alertThreshold ? "WARNING_80" : null;
    const alreadySentThisMonth =
      budget.lastAlertSentAt &&
      budget.lastAlertSentAt >= monthStart &&
      budget.lastAlertLevel === level;

    if (level && !alreadySentThisMonth) {
      await prisma.$transaction([
        prisma.budget.update({
          where: { id: budget.id },
          data: { lastAlertSentAt: now, lastAlertLevel: level },
        }),
        prisma.notification.create({
          data: {
            userId: budget.userId,
            type: "BUDGET_ALERT",
            title: level === "EXCEEDED_100" ? "Monthly Budget Exceeded" : "Budget Threshold Reached",
            message: `You have used ${(ratio * 100).toFixed(1)}% ($${monthSpend.toFixed(2)} / $${budget.amount.toFixed(0)}) of your monthly budget.`,
          },
        }),
      ]);
      alertsSent++;
      await invalidateUserCache(budget.userId);
    }
  }

  const res: CronRunResult = {
    jobName: "budget-alerts",
    status: "SUCCESS",
    processedCount: budgets.length,
    details: { alertsTriggered: alertsSent },
    durationMs: Math.max(1, Math.round(performance.now() - t0)),
  };
  await logCronExecution(res, startedAt);
  return res;
}

export async function runMonthlyInsightsJob(): Promise<CronRunResult> {
  const startedAt = new Date();
  const t0 = performance.now();
  let generated = 0;

  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    for (const user of db.users) {
      const txs = db.transactions.filter((t) => t.userId === user.id);
      const budget = db.budgets.find((b) => b.userId === user.id) ?? null;
      const result = await generateSpendingInsights({
        accountName: "All Connected Accounts",
        transactions: txs,
        budget,
      });
      await saveAiInsightRecord(user.id, null, result);
      db.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 6)}`,
        userId: user.id,
        type: "MONTHLY_INSIGHT",
        title: "Scheduled AI Spending Digest",
        message: result.summary.slice(0, 140),
        read: false,
        createdAt: new Date().toISOString(),
      });
      generated++;
    }

    const res: CronRunResult = {
      jobName: "monthly-insights",
      status: "SUCCESS",
      processedCount: generated,
      details: { reportsGenerated: generated },
      durationMs: Math.max(1, Math.round(performance.now() - t0)),
    };
    await logCronExecution(res, startedAt);
    return res;
  }

  const users = await prisma.user.findMany({ select: { id: true } });
  for (const user of users) {
    const [rawTxs, rawBudget] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId: user.id },
        orderBy: { date: "desc" },
        take: 150,
      }),
      prisma.budget.findUnique({ where: { userId: user.id } }),
    ]);

    if (rawTxs.length === 0) continue;

    const result = await generateSpendingInsights({
      accountName: "All Connected Accounts",
      transactions: rawTxs.map((t) => ({
        id: t.id,
        userId: t.userId,
        accountId: t.accountId,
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
        aiCategorized: t.aiCategorized,
        aiConfidence: t.aiConfidence,
      })),
      budget: rawBudget
        ? {
            id: rawBudget.id,
            userId: rawBudget.userId,
            amount: rawBudget.amount,
            alertThreshold: rawBudget.alertThreshold,
          }
        : null,
    });

    await saveAiInsightRecord(user.id, null, result);
    await prisma.notification.create({
      data: {
        userId: user.id,
        type: "MONTHLY_INSIGHT",
        title: "Scheduled AI Spending Digest",
        message: result.summary.slice(0, 140),
      },
    });
    generated++;
  }

  const res: CronRunResult = {
    jobName: "monthly-insights",
    status: "SUCCESS",
    processedCount: generated,
    details: { reportsGenerated: generated },
    durationMs: Math.max(1, Math.round(performance.now() - t0)),
  };
  await logCronExecution(res, startedAt);
  return res;
}

export async function runPlaidSyncJob(): Promise<CronRunResult> {
  const startedAt = new Date();
  const t0 = performance.now();
  let itemsProcessed = 0;
  let transactionsSynced = 0;

  if (!isDatabaseConfigured()) {
    const db = getDemoDb();
    const now = new Date().toISOString();
    for (const item of db.plaidItems) {
      item.lastSyncedAt = now;
      item.cursor = `cursor_cron_${Date.now()}`;
      itemsProcessed++;
    }
    const res: CronRunResult = {
      jobName: "plaid-sync",
      status: "SUCCESS",
      processedCount: itemsProcessed,
      details: { itemsProcessed, transactionsSynced: 0, mode: "sandbox" },
      durationMs: Math.max(1, Math.round(performance.now() - t0)),
    };
    await logCronExecution(res, startedAt);
    return res;
  }

  const items = await prisma.plaidItem.findMany({ where: { status: "ACTIVE" } });
  for (const item of items) {
    transactionsSynced += await syncPlaidItemById(item.id);
    itemsProcessed++;
  }

  const res: CronRunResult = {
    jobName: "plaid-sync",
    status: "SUCCESS",
    processedCount: itemsProcessed,
    details: { itemsProcessed, transactionsSynced },
    durationMs: Math.max(1, Math.round(performance.now() - t0)),
  };
  await logCronExecution(res, startedAt);
  return res;
}
