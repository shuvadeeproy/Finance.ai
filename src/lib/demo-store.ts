import type {
  AccountDTO,
  AiInsightDTO,
  BudgetDTO,
  CronLogDTO,
  NotificationDTO,
  TransactionDTO,
  UserDTO,
} from "./types";

export interface DemoPlaidItem {
  id: string;
  userId: string;
  itemId: string;
  institutionName: string;
  cursor: string;
  status: string;
  lastSyncedAt: string;
}

export interface DemoDatabase {
  users: Array<UserDTO & { passwordHash: string }>;
  plaidItems: DemoPlaidItem[];
  accounts: AccountDTO[];
  transactions: TransactionDTO[];
  budgets: BudgetDTO[];
  insights: AiInsightDTO[];
  notifications: NotificationDTO[];
  cronLogs: CronLogDTO[];
}

export const DEMO_USER_ID = "demo-user-welth";

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function daysFromNowIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

function createInitialDemoDatabase(): DemoDatabase {
  const now = new Date().toISOString();
  return {
    users: [
      {
        id: DEMO_USER_ID,
        email: "demo@welth.ai",
        name: "Alex Rivera",
        isDemo: true,
        passwordHash: "$2a$10$demoHashPlaceholderNotUsedForDemoLogin",
      },
    ],
    plaidItems: [
      {
        id: "plaid-item-chase",
        userId: DEMO_USER_ID,
        itemId: "item_sandbox_chase_01",
        institutionName: "Chase Bank",
        cursor: "cursor_chase_v1",
        status: "ACTIVE",
        lastSyncedAt: now,
      },
      {
        id: "plaid-item-amex",
        userId: DEMO_USER_ID,
        itemId: "item_sandbox_amex_02",
        institutionName: "American Express",
        cursor: "cursor_amex_v1",
        status: "ACTIVE",
        lastSyncedAt: now,
      },
    ],
    accounts: [
      {
        id: "acc-chase-checking",
        userId: DEMO_USER_ID,
        plaidItemId: "plaid-item-chase",
        plaidAccountId: "plaid_acc_chase_chk",
        name: "Chase Total Checking",
        officialName: "Chase Total Checking®",
        mask: "4821",
        type: "CHECKING",
        subtype: "checking",
        currentBalance: 14280.45,
        availableBalance: 14050.45,
        currency: "USD",
        isDefault: true,
        color: "#10b981",
        institutionName: "Chase Bank",
        lastSyncedAt: now,
      },
      {
        id: "acc-amex-gold",
        userId: DEMO_USER_ID,
        plaidItemId: "plaid-item-amex",
        plaidAccountId: "plaid_acc_amex_gold",
        name: "Amex Gold Rewards",
        officialName: "American Express® Gold Card",
        mask: "1009",
        type: "CREDIT",
        subtype: "credit card",
        currentBalance: 1842.6,
        availableBalance: 18157.4,
        currency: "USD",
        isDefault: false,
        color: "#f59e0b",
        institutionName: "American Express",
        lastSyncedAt: now,
      },
      {
        id: "acc-fidelity-savings",
        userId: DEMO_USER_ID,
        plaidItemId: null,
        plaidAccountId: null,
        name: "High-Yield Reserve",
        officialName: "Welth Treasury Reserve",
        mask: "9034",
        type: "SAVINGS",
        subtype: "savings",
        currentBalance: 38450.0,
        availableBalance: 38450.0,
        currency: "USD",
        isDefault: false,
        color: "#6366f1",
        institutionName: "Treasury Vault",
        lastSyncedAt: now,
      },
    ],
    transactions: [
      {
        id: "tx-01",
        userId: DEMO_USER_ID,
        accountId: "acc-chase-checking",
        amount: 4650.0,
        type: "INCOME",
        category: "Salary",
        merchantName: "Acme Corp Payroll",
        description: "Bi-weekly Direct Deposit",
        date: daysAgoIso(2),
        pending: false,
        isRecurring: true,
        recurringInterval: "MONTHLY",
        nextRecurringDate: daysFromNowIso(12),
        aiCategorized: false,
      },
      {
        id: "tx-02",
        userId: DEMO_USER_ID,
        accountId: "acc-chase-checking",
        amount: 2150.0,
        type: "EXPENSE",
        category: "Housing",
        merchantName: "Avalon Bay Apartments",
        description: "Monthly Apartment Rent",
        date: daysAgoIso(4),
        pending: false,
        isRecurring: true,
        recurringInterval: "MONTHLY",
        nextRecurringDate: daysFromNowIso(26),
        aiCategorized: false,
      },
      {
        id: "tx-03",
        userId: DEMO_USER_ID,
        accountId: "acc-amex-gold",
        amount: 146.82,
        type: "EXPENSE",
        category: "Groceries",
        merchantName: "Whole Foods Market",
        description: "Weekly organic groceries & produce",
        date: daysAgoIso(1),
        pending: false,
        isRecurring: false,
        aiCategorized: true,
        aiConfidence: 0.97,
      },
      {
        id: "tx-04",
        userId: DEMO_USER_ID,
        accountId: "acc-amex-gold",
        amount: 18.45,
        type: "EXPENSE",
        category: "Food & Dining",
        merchantName: "Blue Bottle Coffee",
        description: "Morning espresso & pastry",
        date: daysAgoIso(1),
        pending: true,
        isRecurring: false,
        aiCategorized: true,
        aiConfidence: 0.95,
      },
      {
        id: "tx-05",
        userId: DEMO_USER_ID,
        accountId: "acc-chase-checking",
        amount: 112.4,
        type: "EXPENSE",
        category: "Utilities",
        merchantName: "ConEdison Electric",
        description: "Monthly electricity utility bill",
        date: daysAgoIso(6),
        pending: false,
        isRecurring: true,
        recurringInterval: "MONTHLY",
        nextRecurringDate: daysFromNowIso(24),
        aiCategorized: true,
        aiConfidence: 0.98,
      },
      {
        id: "tx-06",
        userId: DEMO_USER_ID,
        accountId: "acc-amex-gold",
        amount: 22.99,
        type: "EXPENSE",
        category: "Subscriptions",
        merchantName: "Netflix & Spotify Bundle",
        description: "Streaming subscriptions",
        date: daysAgoIso(7),
        pending: false,
        isRecurring: true,
        recurringInterval: "MONTHLY",
        nextRecurringDate: daysAgoIso(0),
        aiCategorized: true,
        aiConfidence: 0.99,
      },
      {
        id: "tx-07",
        userId: DEMO_USER_ID,
        accountId: "acc-amex-gold",
        amount: 64.2,
        type: "EXPENSE",
        category: "Transportation",
        merchantName: "Uber",
        description: "Airport & downtown rides",
        date: daysAgoIso(5),
        pending: false,
        isRecurring: false,
        aiCategorized: true,
        aiConfidence: 0.96,
      },
      {
        id: "tx-08",
        userId: DEMO_USER_ID,
        accountId: "acc-amex-gold",
        amount: 289.0,
        type: "EXPENSE",
        category: "Shopping",
        merchantName: "Apple Store",
        description: "USB-C dock & accessories",
        date: daysAgoIso(9),
        pending: false,
        isRecurring: false,
        aiCategorized: true,
        aiConfidence: 0.93,
      },
      {
        id: "tx-09",
        userId: DEMO_USER_ID,
        accountId: "acc-chase-checking",
        amount: 1250.0,
        type: "INCOME",
        category: "Freelance",
        merchantName: "Stripe Payout",
        description: "Advisory consulting sprint",
        date: daysAgoIso(11),
        pending: false,
        isRecurring: false,
        aiCategorized: false,
      },
      {
        id: "tx-10",
        userId: DEMO_USER_ID,
        accountId: "acc-amex-gold",
        amount: 94.5,
        type: "EXPENSE",
        category: "Food & Dining",
        merchantName: "Sweetgreen & Dinner",
        description: "Team lunch & dinner takeout",
        date: daysAgoIso(3),
        pending: false,
        isRecurring: false,
        aiCategorized: true,
        aiConfidence: 0.94,
      },
      {
        id: "tx-11",
        userId: DEMO_USER_ID,
        accountId: "acc-chase-checking",
        amount: 4650.0,
        type: "INCOME",
        category: "Salary",
        merchantName: "Acme Corp Payroll",
        description: "Bi-weekly Direct Deposit",
        date: daysAgoIso(16),
        pending: false,
        isRecurring: false,
        aiCategorized: false,
      },
      {
        id: "tx-12",
        userId: DEMO_USER_ID,
        accountId: "acc-fidelity-savings",
        amount: 148.25,
        type: "INCOME",
        category: "Investments",
        merchantName: "Treasury Yield",
        description: "Monthly 4.6% APY interest payout",
        date: daysAgoIso(5),
        pending: false,
        isRecurring: true,
        recurringInterval: "MONTHLY",
        nextRecurringDate: daysFromNowIso(25),
        aiCategorized: false,
      },
      {
        id: "tx-13",
        userId: DEMO_USER_ID,
        accountId: "acc-amex-gold",
        amount: 54.0,
        type: "EXPENSE",
        category: "Healthcare",
        merchantName: "CVS Pharmacy",
        description: "Prescription & wellness",
        date: daysAgoIso(13),
        pending: false,
        isRecurring: false,
        aiCategorized: true,
        aiConfidence: 0.96,
      },
      {
        id: "tx-14",
        userId: DEMO_USER_ID,
        accountId: "acc-amex-gold",
        amount: 118.4,
        type: "EXPENSE",
        category: "Groceries",
        merchantName: "Trader Joe's",
        description: "Household pantry restock",
        date: daysAgoIso(8),
        pending: false,
        isRecurring: false,
        aiCategorized: true,
        aiConfidence: 0.97,
      },
    ],
    budgets: [
      {
        id: "budget-demo-1",
        userId: DEMO_USER_ID,
        amount: 3800,
        alertThreshold: 0.8,
        lastAlertSentAt: null,
        lastAlertLevel: null,
      },
    ],
    insights: [
      {
        id: "insight-demo-1",
        userId: DEMO_USER_ID,
        accountId: null,
        period: new Date().toISOString().slice(0, 7),
        summary:
          "Your savings rate stands at 70.1% this period with Housing (68.7% of expenses) and Groceries ($265.22) as top spend drivers. Budget utilization is currently healthy.",
        highlights: [
          "Net positive cashflow of +$7,571.49 across all connected accounts.",
          "Groceries and Food & Dining combined are 12% lower than typical urban benchmarks.",
          "Treasury Reserve earned $148.25 in passive yield this month.",
        ],
        anomalies: [
          {
            title: "One-off Electronics Spend",
            detail: "$289.00 at Apple Store on Amex Gold exceeds your rolling 30-day Shopping average.",
            severity: "low",
          },
        ],
        recommendations: [
          {
            title: "Automate Excess Checking Sweep",
            potentialMonthlySavings: 185,
            action: "Sweep $4,000 from Chase Checking into High-Yield Reserve to capture 4.6% APY.",
          },
          {
            title: "Consolidate Recurring Media Subscriptions",
            potentialMonthlySavings: 23,
            action: "Audit overlapping streaming plans before next monthly billing cycle.",
          },
        ],
        modelUsed: "llama-3.3-70b-versatile (seeded)",
        latencyMs: 312,
        createdAt: daysAgoIso(1),
      },
    ],
    notifications: [
      {
        id: "notif-1",
        userId: DEMO_USER_ID,
        type: "PLAID_SYNC",
        title: "Plaid Sync Complete",
        message: "Synced 2 linked institutions (Chase Bank & American Express) with zero errors.",
        read: false,
        createdAt: daysAgoIso(0),
      },
      {
        id: "notif-2",
        userId: DEMO_USER_ID,
        type: "MONTHLY_INSIGHT",
        title: "AI Spending Digest Ready",
        message: "Groq Llama 3 analyzed 14 transactions and found $208/mo in optimization opportunities.",
        read: false,
        createdAt: daysAgoIso(1),
      },
    ],
    cronLogs: [
      {
        id: "cron-log-1",
        jobName: "plaid-sync",
        status: "SUCCESS",
        processedCount: 2,
        details: { added: 3, modified: 1, removed: 0 },
        durationMs: 245,
        startedAt: daysAgoIso(0),
        completedAt: daysAgoIso(0),
      },
      {
        id: "cron-log-2",
        jobName: "budget-alerts",
        status: "SUCCESS",
        processedCount: 1,
        details: { thresholdChecked: 0.8, alertsTriggered: 0 },
        durationMs: 38,
        startedAt: daysAgoIso(0),
        completedAt: daysAgoIso(0),
      },
    ],
  };
}

const globalForDemo = globalThis as unknown as {
  welthDemoDb: DemoDatabase | undefined;
};

export function getDemoDb(): DemoDatabase {
  if (!globalForDemo.welthDemoDb) {
    globalForDemo.welthDemoDb = createInitialDemoDatabase();
  }
  return globalForDemo.welthDemoDb;
}
