import { Configuration, CountryCode, PlaidApi, PlaidEnvironments, Products } from "plaid";
import crypto from "crypto";

export function isPlaidConfigured(): boolean {
  return Boolean(process.env.PLAID_CLIENT_ID?.trim() && process.env.PLAID_SECRET?.trim());
}

export function getPlaidClient(): PlaidApi | null {
  if (!isPlaidConfigured()) return null;

  const envName = (process.env.PLAID_ENV || "sandbox").toLowerCase();
  const basePath =
    envName === "production"
      ? PlaidEnvironments.production
      : envName === "development"
        ? PlaidEnvironments.development
        : PlaidEnvironments.sandbox;

  const configuration = new Configuration({
    basePath,
    baseOptions: {
      headers: {
        "PLAID-CLIENT-ID": process.env.PLAID_CLIENT_ID!.trim(),
        "PLAID-SECRET": process.env.PLAID_SECRET!.trim(),
      },
    },
  });

  return new PlaidApi(configuration);
}

export async function createPlaidLinkToken(userId: string): Promise<{
  linkToken: string;
  mode: "PLAID_LIVE" | "PLAID_SANDBOX_SIMULATOR";
}> {
  const client = getPlaidClient();
  if (!client) {
    return {
      linkToken: `link-sandbox-sim-${crypto.randomUUID()}`,
      mode: "PLAID_SANDBOX_SIMULATOR",
    };
  }

  const response = await client.linkTokenCreate({
    user: { client_user_id: userId },
    client_name: "Welth Finance AI",
    products: [Products.Transactions],
    country_codes: [CountryCode.Us],
    language: "en",
    ...(process.env.PLAID_WEBHOOK_URL?.trim()
      ? { webhook: process.env.PLAID_WEBHOOK_URL.trim() }
      : {}),
  });

  return {
    linkToken: response.data.link_token,
    mode: "PLAID_LIVE",
  };
}

export function mapPlaidAccountType(type: string): "CHECKING" | "SAVINGS" | "CREDIT" | "INVESTMENT" {
  const upper = type.toUpperCase();
  if (upper === "CREDIT") return "CREDIT";
  if (upper === "INVESTMENT" || upper === "BROKERAGE") return "INVESTMENT";
  if (upper === "DEPOSITORY") return "CHECKING";
  return "SAVINGS";
}

export function mapPlaidPersonalFinanceCategory(primary?: string | null): string {
  if (!primary) return "Other";
  const map: Record<string, string> = {
    INCOME: "Salary",
    FOOD_AND_DRINK: "Food & Dining",
    GENERAL_MERCHANDISE: "Shopping",
    TRANSPORTATION: "Transportation",
    TRAVEL: "Travel",
    RENT_AND_UTILITIES: "Utilities",
    ENTERTAINMENT: "Entertainment",
    MEDICAL: "Healthcare",
    GENERAL_SERVICES: "Subscriptions",
    HOME_IMPROVEMENT: "Housing",
  };
  return map[primary.toUpperCase()] || "Other";
}

export interface SandboxInstitutionTemplate {
  institutionId: string;
  institutionName: string;
  accounts: Array<{
    name: string;
    mask: string;
    type: "CHECKING" | "SAVINGS" | "CREDIT" | "INVESTMENT";
    subtype: string;
    currentBalance: number;
    color: string;
  }>;
  sampleTransactions: Array<{
    merchantName: string;
    description: string;
    amount: number;
    type: "INCOME" | "EXPENSE";
    category: string;
  }>;
}

export const SANDBOX_INSTITUTIONS: SandboxInstitutionTemplate[] = [
  {
    institutionId: "ins_109508",
    institutionName: "Mercury Business & Checking",
    accounts: [
      {
        name: "Mercury Checking",
        mask: "7741",
        type: "CHECKING",
        subtype: "checking",
        currentBalance: 9420.15,
        color: "#0ea5e9",
      },
    ],
    sampleTransactions: [
      {
        merchantName: "Vercel Inc.",
        description: "Vercel Pro Team Hosting",
        amount: 20.0,
        type: "EXPENSE",
        category: "Subscriptions",
      },
      {
        merchantName: "Delta Air Lines",
        description: "SFO to NYC Flight Ticket",
        amount: 342.8,
        type: "EXPENSE",
        category: "Travel",
      },
      {
        merchantName: "Client Wire Payout",
        description: "Q4 Design Retainer Deposit",
        amount: 2400.0,
        type: "INCOME",
        category: "Freelance",
      },
    ],
  },
  {
    institutionId: "ins_109509",
    institutionName: "Capital One Venture",
    accounts: [
      {
        name: "Capital One Venture X",
        mask: "3318",
        type: "CREDIT",
        subtype: "credit card",
        currentBalance: 785.4,
        color: "#ec4899",
      },
    ],
    sampleTransactions: [
      {
        merchantName: "Chipotle Mexican Grill",
        description: "Lunch Bowl",
        amount: 16.75,
        type: "EXPENSE",
        category: "Food & Dining",
      },
      {
        merchantName: "Shell Station",
        description: "Fuel Purchase",
        amount: 52.1,
        type: "EXPENSE",
        category: "Transportation",
      },
    ],
  },
];
