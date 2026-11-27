export interface CategoryMeta {
  name: string;
  color: string;
  keywords: string[];
  type: "EXPENSE" | "INCOME" | "BOTH";
}

export const FINANCE_CATEGORIES: CategoryMeta[] = [
  {
    name: "Housing",
    color: "#6366f1",
    type: "EXPENSE",
    keywords: ["rent", "mortgage", "apartment", "hoa", "property", "lease"],
  },
  {
    name: "Groceries",
    color: "#10b981",
    type: "EXPENSE",
    keywords: ["whole foods", "trader joe", "kroger", "walmart", "target", "grocery", "aldi", "costco", "market"],
  },
  {
    name: "Food & Dining",
    color: "#f59e0b",
    type: "EXPENSE",
    keywords: ["starbucks", "coffee", "cafe", "restaurant", "chipotle", "doordash", "ubereats", "pizza", "diner", "sushi", "bakery"],
  },
  {
    name: "Transportation",
    color: "#06b6d4",
    type: "EXPENSE",
    keywords: ["uber", "lyft", "shell", "chevron", "gas", "fuel", "metro", "transit", "airline", "parking", "delta"],
  },
  {
    name: "Utilities",
    color: "#8b5cf6",
    type: "EXPENSE",
    keywords: ["electric", "water", "internet", "comcast", "verizon", "at&t", "t-mobile", "pg&e", "utility"],
  },
  {
    name: "Subscriptions",
    color: "#ec4899",
    type: "EXPENSE",
    keywords: ["netflix", "spotify", "icloud", "openai", "anthropic", "aws", "vercel", "adobe", "subscription", "prime"],
  },
  {
    name: "Shopping",
    color: "#f97316",
    type: "EXPENSE",
    keywords: ["amazon", "apple", "best buy", "nike", "zara", "ikea", "store", "retail"],
  },
  {
    name: "Healthcare",
    color: "#ef4444",
    type: "EXPENSE",
    keywords: ["pharmacy", "cvs", "walgreens", "clinic", "dental", "hospital", "medical", "health"],
  },
  {
    name: "Entertainment",
    color: "#14b8a6",
    type: "EXPENSE",
    keywords: ["cinema", "movie", "amc", "concert", "ticketmaster", "steam", "playstation", "gym"],
  },
  {
    name: "Travel",
    color: "#3b82f6",
    type: "EXPENSE",
    keywords: ["airbnb", "hotel", "marriott", "hilton", "expedia", "flight", "united"],
  },
  {
    name: "Salary",
    color: "#22c55e",
    type: "INCOME",
    keywords: ["payroll", "salary", "direct deposit", "paycheck", "gusto", "adp"],
  },
  {
    name: "Freelance",
    color: "#84cc16",
    type: "INCOME",
    keywords: ["stripe", "invoice", "consulting", "freelance", "client payment"],
  },
  {
    name: "Investments",
    color: "#0ea5e9",
    type: "BOTH",
    keywords: ["dividend", "interest", "vanguard", "fidelity", "schwab", "robinhood"],
  },
  {
    name: "Other",
    color: "#64748b",
    type: "BOTH",
    keywords: [],
  },
];

export const CATEGORY_COLOR_MAP: Record<string, string> = Object.fromEntries(
  FINANCE_CATEGORIES.map((c) => [c.name, c.color])
);

export function inferCategoryFromText(text: string, type: "INCOME" | "EXPENSE" = "EXPENSE"): string {
  const lower = text.toLowerCase();
  for (const cat of FINANCE_CATEGORIES) {
    if (cat.type !== "BOTH" && cat.type !== type) continue;
    if (cat.keywords.some((kw) => lower.includes(kw))) {
      return cat.name;
    }
  }
  return type === "INCOME" ? "Salary" : "Other";
}
