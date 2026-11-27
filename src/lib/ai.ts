import Groq from "groq-sdk";
import { z } from "zod";
import { FINANCE_CATEGORIES, inferCategoryFromText } from "./categories";
import type { BudgetDTO, ReceiptExtractionResult, TransactionDTO } from "./types";

const ALLOWED_CATEGORY_NAMES = FINANCE_CATEGORIES.map((c) => c.name);

const ReceiptSchema = z.object({
  merchantName: z.string().min(1).default("Unknown Merchant"),
  amount: z.number().nonnegative().default(0),
  date: z.string().default(() => new Date().toISOString().slice(0, 10)),
  category: z.string().default("Other"),
  description: z.string().default("Scanned receipt expense"),
  items: z
    .array(
      z.object({
        name: z.string(),
        price: z.number().nonnegative(),
      })
    )
    .default([]),
  confidence: z.number().min(0).max(1).default(0.85),
});

const InsightsSchema = z.object({
  summary: z.string().min(10),
  highlights: z.array(z.string()).min(1).max(5),
  anomalies: z
    .array(
      z.object({
        title: z.string(),
        detail: z.string(),
        severity: z.enum(["low", "medium", "high"]),
      })
    )
    .max(5),
  recommendations: z
    .array(
      z.object({
        title: z.string(),
        potentialMonthlySavings: z.number().nonnegative(),
        action: z.string(),
      })
    )
    .min(1)
    .max(5),
});

function getGroqClient(): Groq | null {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;
  return new Groq({ apiKey });
}

function getTextModel(): string {
  return process.env.GROQ_TEXT_MODEL?.trim() || "llama-3.3-70b-versatile";
}

function getVisionModel(): string {
  return (
    process.env.GROQ_VISION_MODEL?.trim() ||
    "meta-llama/llama-4-scout-17b-16e-instruct"
  );
}

function normalizeCategory(raw: string): string {
  const match = ALLOWED_CATEGORY_NAMES.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase()
  );
  return match || inferCategoryFromText(raw, "EXPENSE");
}

function deterministicParseReceipt(rawText: string): z.infer<typeof ReceiptSchema> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const merchantName = lines[0]?.slice(0, 50) || "Local Merchant";

  const totalRegex =
    /(?:total|amount\s*due|balance\s*due|grand\s*total|subtotal)[^\d$]*\$?\s*(\d+(?:[.,]\d{2})?)/i;
  const totalMatch = rawText.match(totalRegex);
  const allAmounts = Array.from(rawText.matchAll(/\$?\s*(\d+\.\d{2})/g)).map((m) =>
    parseFloat(m[1])
  );
  const amount = totalMatch
    ? parseFloat(totalMatch[1].replace(",", "."))
    : allAmounts.length > 0
      ? Math.max(...allAmounts)
      : 24.5;

  const dateMatch = rawText.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})/);
  let parsedDate = new Date().toISOString().slice(0, 10);
  if (dateMatch) {
    const dt = new Date(dateMatch[1]);
    if (!Number.isNaN(dt.getTime())) {
      parsedDate = dt.toISOString().slice(0, 10);
    }
  }

  const items: Array<{ name: string; price: number }> = [];
  for (const line of lines.slice(1, 12)) {
    if (/total|tax|subtotal|change|visa|mastercard/i.test(line)) continue;
    const itemMatch = line.match(/^(.+?)\s+\$?(\d+\.\d{2})$/);
    if (itemMatch) {
      items.push({
        name: itemMatch[1].trim().slice(0, 40),
        price: parseFloat(itemMatch[2]),
      });
    }
  }

  const category = inferCategoryFromText(`${merchantName} ${rawText}`, "EXPENSE");

  return {
    merchantName,
    amount: Number.isFinite(amount) ? Number(amount.toFixed(2)) : 0,
    date: parsedDate,
    category,
    description: `${merchantName} receipt (${items.length || 1} item${items.length === 1 ? "" : "s"})`,
    items,
    confidence: 0.78,
  };
}

async function runTesseractOcr(imageBase64: string): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const cleanBase64 = imageBase64.includes(",")
    ? imageBase64.split(",")[1]
    : imageBase64;
  const buffer = Buffer.from(cleanBase64, "base64");
  const worker = await createWorker("eng");
  try {
    const result = await worker.recognize(buffer);
    return result.data.text || "";
  } finally {
    await worker.terminate();
  }
}

export async function extractReceiptWithOcrAndGroq(input: {
  imageBase64?: string;
  rawText?: string;
  fileName: string;
}): Promise<ReceiptExtractionResult> {
  const started = performance.now();
  const groq = getGroqClient();

  let rawText = input.rawText?.trim() || "";
  let ocrEngine = input.rawText ? "TEXT_INPUT" : "TESSERACT_OCR";

  // Step 1: If Groq Vision is configured and an image is supplied, try multimodal extraction directly
  if (groq && input.imageBase64 && !rawText) {
    const dataUrl = input.imageBase64.startsWith("data:")
      ? input.imageBase64
      : `data:image/jpeg;base64,${input.imageBase64}`;

    try {
      const visionModel = getVisionModel();
      const completion = await groq.chat.completions.create({
        model: visionModel,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are a receipt OCR and financial categorization engine. Extract JSON with keys:
merchantName (string), amount (number), date (YYYY-MM-DD), category (one of: ${ALLOWED_CATEGORY_NAMES.join(", ")}), description (string), items (array of {name, price}), confidence (0..1), rawText (transcribed receipt text).`,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Extract the receipt fields and transcribe the receipt text accurately.",
              },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      });

      const content = completion.choices[0]?.message?.content || "{}";
      const parsedJson = JSON.parse(content);
      const validated = ReceiptSchema.parse(parsedJson);
      return {
        ...validated,
        category: normalizeCategory(validated.category),
        rawText: typeof parsedJson.rawText === "string" ? parsedJson.rawText : "Transcribed via Groq Vision",
        ocrEngine: "GROQ_VISION",
        llmModel: visionModel,
        latencyMs: Math.round(performance.now() - started),
      };
    } catch {
      // Fall back to Tesseract OCR + Groq Llama 3 text model
    }
  }

  // Step 2: Run local Tesseract.js OCR if image provided and rawText is still empty
  if (input.imageBase64 && !rawText) {
    try {
      rawText = (await runTesseractOcr(input.imageBase64)).trim();
      ocrEngine = "TESSERACT_OCR";
    } catch {
      rawText = "";
    }
  }

  if (!rawText) {
    rawText = `Receipt file: ${input.fileName}\nSubtotal $24.00\nTotal $24.00`;
    ocrEngine = "FILENAME_FALLBACK";
  }

  // Step 3: Structure & categorize OCR text with Groq Llama 3
  if (groq) {
    try {
      const textModel = getTextModel();
      const completion = await groq.chat.completions.create({
        model: textModel,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You parse noisy receipt OCR text into strict JSON with keys:
merchantName (string), amount (number), date (YYYY-MM-DD), category (exactly one of: ${ALLOWED_CATEGORY_NAMES.join(", ")}), description (short summary), items (array of {name: string, price: number}), confidence (0..1).`,
          },
          {
            role: "user",
            content: `Parse this receipt OCR text:\n\n${rawText}`,
          },
        ],
      });

      const content = completion.choices[0]?.message?.content || "{}";
      const validated = ReceiptSchema.parse(JSON.parse(content));
      return {
        ...validated,
        category: normalizeCategory(validated.category),
        rawText,
        ocrEngine,
        llmModel: textModel,
        latencyMs: Math.round(performance.now() - started),
      };
    } catch {
      // Fall through to deterministic parser if Groq API fails
    }
  }

  const fallback = deterministicParseReceipt(rawText);
  return {
    ...fallback,
    rawText,
    ocrEngine,
    llmModel: "deterministic-parser-fallback",
    latencyMs: Math.round(performance.now() - started),
  };
}

export async function generateSpendingInsights(params: {
  accountName: string;
  transactions: TransactionDTO[];
  budget: BudgetDTO | null;
}): Promise<{
  summary: string;
  highlights: string[];
  anomalies: Array<{ title: string; detail: string; severity: "low" | "medium" | "high" }>;
  recommendations: Array<{ title: string; potentialMonthlySavings: number; action: string }>;
  modelUsed: string;
  latencyMs: number;
}> {
  const started = performance.now();
  const expenses = params.transactions.filter((t) => t.type === "EXPENSE");
  const income = params.transactions.filter((t) => t.type === "INCOME");

  const totalExpense = expenses.reduce((sum, t) => sum + t.amount, 0);
  const totalIncome = income.reduce((sum, t) => sum + t.amount, 0);

  const byCategory: Record<string, number> = {};
  for (const tx of expenses) {
    byCategory[tx.category] = (byCategory[tx.category] || 0) + tx.amount;
  }

  const sortedCategories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const topCategory = sortedCategories[0]?.[0] || "Other";
  const topCategorySpend = sortedCategories[0]?.[1] || 0;
  const recurringExpenses = expenses.filter((t) => t.isRecurring);
  const recurringTotal = recurringExpenses.reduce((s, t) => s + t.amount, 0);

  const groq = getGroqClient();
  if (groq && params.transactions.length > 0) {
    try {
      const model = getTextModel();
      const digestContext = {
        accountName: params.accountName,
        totalIncome: Number(totalIncome.toFixed(2)),
        totalExpense: Number(totalExpense.toFixed(2)),
        budgetLimit: params.budget?.amount ?? null,
        categoryTotals: Object.fromEntries(
          sortedCategories.map(([k, v]) => [k, Number(v.toFixed(2))])
        ),
        recurringExpensesCount: recurringExpenses.length,
        recurringMonthlyBurn: Number(recurringTotal.toFixed(2)),
        recentExpenses: expenses.slice(0, 15).map((t) => ({
          merchant: t.merchantName || t.description,
          category: t.category,
          amount: t.amount,
          date: t.date.slice(0, 10),
        })),
      };

      const completion = await groq.chat.completions.create({
        model,
        temperature: 0.25,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a concise personal finance AI advisor. Return strict JSON with keys: summary (string), highlights (string[]), anomalies ({title, detail, severity: low|medium|high}[]), recommendations ({title, potentialMonthlySavings: number, action: string}[]). Base every number strictly on the provided financial digest.",
          },
          {
            role: "user",
            content: JSON.stringify(digestContext),
          },
        ],
      });

      const parsed = InsightsSchema.parse(
        JSON.parse(completion.choices[0]?.message?.content || "{}")
      );
      return {
        ...parsed,
        modelUsed: model,
        latencyMs: Math.round(performance.now() - started),
      };
    } catch {
      // Fall back to deterministic financial analysis
    }
  }

  const savingsRate =
    totalIncome > 0 ? Math.max(0, ((totalIncome - totalExpense) / totalIncome) * 100) : 0;
  const budgetRatio =
    params.budget && params.budget.amount > 0
      ? (totalExpense / params.budget.amount) * 100
      : null;

  const avgExpense = expenses.length > 0 ? totalExpense / expenses.length : 0;
  const outlier = expenses.find((t) => t.amount > avgExpense * 2.2 && t.category !== "Housing");

  return {
    summary: `Across ${params.accountName}, total inflows are $${totalIncome.toFixed(2)} against $${totalExpense.toFixed(2)} in expenses (${savingsRate.toFixed(1)}% savings rate). ${topCategory} is your largest expense driver at $${topCategorySpend.toFixed(2)}.`,
    highlights: [
      `Top category: ${topCategory} accounts for $${topCategorySpend.toFixed(2)} across ${expenses.filter((e) => e.category === topCategory).length} transaction(s).`,
      `Recurring commitments total $${recurringTotal.toFixed(2)} across ${recurringExpenses.length} scheduled item(s).`,
      budgetRatio !== null
        ? `Monthly budget utilization is at ${budgetRatio.toFixed(1)}% of your $${params.budget!.amount.toFixed(0)} limit.`
        : "Set a monthly spending budget to activate automated 80%/100% threshold alerts.",
    ],
    anomalies: outlier
      ? [
          {
            title: `Above-Average ${outlier.category} Spend`,
            detail: `$${outlier.amount.toFixed(2)} at ${outlier.merchantName || outlier.description} is more than 2x your average ticket size ($${avgExpense.toFixed(2)}).`,
            severity: outlier.amount > avgExpense * 3.5 ? "high" : "medium",
          },
        ]
      : [],
    recommendations: [
      {
        title: `Cap ${topCategory === "Housing" ? "Discretionary Dining & Shopping" : topCategory} Variance`,
        potentialMonthlySavings: Math.round(Math.max(35, totalExpense * 0.08)),
        action: `Target an 8% reduction in variable spend next month and route savings into High-Yield Reserve.`,
      },
      {
        title: "Review Recurring Subscriptions",
        potentialMonthlySavings: Math.round(Math.max(15, recurringTotal * 0.1)),
        action: "Audit recurring charges scheduled in the automated cron pipeline before renewal.",
      },
    ],
    modelUsed: "analytics-engine-fallback",
    latencyMs: Math.round(performance.now() - started),
  };
}
