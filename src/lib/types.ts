export type AccountType = "CHECKING" | "SAVINGS" | "CREDIT" | "INVESTMENT";
export type TransactionType = "INCOME" | "EXPENSE";
export type RecurringInterval = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
export type StorageMode = "POSTGRES_PRISMA" | "LOCAL_DEMO";

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  isDemo: boolean;
}

export interface AccountDTO {
  id: string;
  userId: string;
  plaidItemId?: string | null;
  plaidAccountId?: string | null;
  name: string;
  officialName?: string | null;
  mask?: string | null;
  type: AccountType | string;
  subtype?: string | null;
  currentBalance: number;
  availableBalance?: number | null;
  currency: string;
  isDefault: boolean;
  color: string;
  institutionName?: string | null;
  lastSyncedAt?: string | null;
}

export interface TransactionDTO {
  id: string;
  userId: string;
  accountId: string;
  plaidTransactionId?: string | null;
  amount: number;
  type: TransactionType | string;
  category: string;
  merchantName?: string | null;
  description: string;
  date: string;
  pending: boolean;
  isRecurring: boolean;
  recurringInterval?: RecurringInterval | string | null;
  nextRecurringDate?: string | null;
  receiptUrl?: string | null;
  aiCategorized: boolean;
  aiConfidence?: number | null;
}

export interface BudgetDTO {
  id: string;
  userId: string;
  amount: number;
  alertThreshold: number;
  lastAlertSentAt?: string | null;
  lastAlertLevel?: string | null;
}

export interface ReceiptExtractionResult {
  merchantName: string;
  amount: number;
  date: string;
  category: string;
  description: string;
  items: Array<{ name: string; price: number }>;
  confidence: number;
  rawText: string;
  ocrEngine: string;
  llmModel: string;
  latencyMs: number;
  warning?: string;
}

export interface AiInsightDTO {
  id: string;
  userId: string;
  accountId?: string | null;
  period: string;
  summary: string;
  highlights: string[];
  anomalies: Array<{ title: string; detail: string; severity: "low" | "medium" | "high" }>;
  recommendations: Array<{ title: string; potentialMonthlySavings: number; action: string }>;
  modelUsed: string;
  latencyMs: number;
  createdAt: string;
}

export interface NotificationDTO {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface CronLogDTO {
  id: string;
  jobName: string;
  status: string;
  processedCount: number;
  details: Record<string, unknown> | null;
  durationMs: number;
  startedAt: string;
  completedAt: string;
}

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  percentage: number;
  color: string;
  count: number;
}

export interface DailySeriesPoint {
  date: string;
  income: number;
  expense: number;
}

export interface AccountOverviewPayload {
  account: AccountDTO | null;
  accounts: AccountDTO[];
  transactions: TransactionDTO[];
  stats: {
    totalBalance: number;
    monthlyIncome: number;
    monthlyExpenses: number;
    netSavings: number;
    savingsRate: number;
    recurringMonthlyTotal: number;
    budgetAmount: number;
    budgetUsedPercent: number;
  };
  categoryBreakdown: CategoryBreakdownItem[];
  dailySeries: DailySeriesPoint[];
  latestInsight: AiInsightDTO | null;
  notifications: NotificationDTO[];
  storageMode: StorageMode;
}
