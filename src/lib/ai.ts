import Groq from "groq-sdk";
import { z } from "zod";
import { FINANCE_CATEGORIES, inferCategoryFromText } from "./categories";
import type { BudgetDTO, ReceiptExtractionResult, TransactionDTO } from "./types";

const ALLOWED_CATEGORY_NAMES = FINANCE_CATEGORIES.map((c) => c.name);

export function coercePriceNumber(val: unknown): number {
  if (typeof val === "number") {
    return Number.isFinite(val) && val >= 0 ? Number(val.toFixed(2)) : 0;
  }
  if (typeof val === "string") {
    const noCommas = val.replace(/,/g, "");
    const match = noCommas.match(/\d+(?:\.\d+)?/);
    if (!match) return 0;
    const parsed = parseFloat(match[0]);
    return Number.isFinite(parsed) && parsed >= 0 ? Number(parsed.toFixed(2)) : 0;
  }
  return 0;
}

const CoercedPrice = z.preprocess((val) => coercePriceNumber(val), z.number().nonnegative());

const ReceiptSchema = z.object({
  merchantName: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : "Unknown Merchant")),
  amount: CoercedPrice.default(0),
  date: z
    .string()
    .nullable()
    .optional()
    .transform((v) => {
      if (v) {
        const dt = new Date(v);
        if (!Number.isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
      }
      return new Date().toISOString().slice(0, 10);
    }),
  category: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : "Other")),
  description: z
    .string()
    .nullable()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : "Scanned receipt expense")),
  items: z
    .array(
      z.object({
        name: z.string().default("Item"),
        price: CoercedPrice.default(0),
      })
    )
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  confidence: z
    .preprocess((val) => {
      if (typeof val === "number" && Number.isFinite(val)) return Math.min(1, Math.max(0, val));
      if (typeof val === "string") {
        const n = parseFloat(val);
        if (Number.isFinite(n)) return Math.min(1, Math.max(0, n > 1 ? n / 100 : n));
      }
      return 0.85;
    }, z.number().min(0).max(1))
    .default(0.85),
  rawText: z.string().nullable().optional(),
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

function getVisionModels(): string[] {
  const configured = process.env.GROQ_VISION_MODEL?.trim();
  const defaults = [
    "meta-llama/llama-4-scout-17b-16e-instruct",
    "meta-llama/llama-4-maverick-17b-128e-instruct",
  ];
  return configured ? [configured, ...defaults.filter((m) => m !== configured)] : defaults;
}

function normalizeCategory(raw: string): string {
  const match = ALLOWED_CATEGORY_NAMES.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase()
  );
  return match || inferCategoryFromText(raw, "EXPENSE");
}

function extractJsonObjectFromText(content: string): Record<string, unknown> {
  const trimmed = content.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      return JSON.parse(fenced[1].trim()) as Record<string, unknown>;
    }
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
    }
    throw new Error("Model response did not contain valid JSON");
  }
}

export function deterministicParseReceipt(rawText: string): z.infer<typeof ReceiptSchema> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const merchantName = lines[0]?.slice(0, 50) || "Local Merchant";

  const totalRegex =
    /(?:grand\s*total|net\s*(?:amount|payable)|amount\s*due|balance\s*due|total\s*payable|total\s*due|total)[^\d$₹€£Rs]*[$₹€£]?\s*(?:Rs\.?\s*)?([\d,]+(?:\.\d{1,2})?)/i;
  const totalMatch = rawText.match(totalRegex);
  const allAmounts = Array.from(
    rawText.matchAll(/(?:[$₹€£]|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)|(\d[\d,]*\.\d{2})/gi)
  )
    .map((m) => parseFloat((m[1] || m[2] || "0").replace(/,/g, "")))
    .filter((n) => Number.isFinite(n) && n > 0);

  const amount = totalMatch
    ? parseFloat(totalMatch[1].replace(/,/g, ""))
    : allAmounts.length > 0
      ? Math.max(...allAmounts)
      : 0;

  const dateMatch = rawText.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/);
  let parsedDate = new Date().toISOString().slice(0, 10);
  if (dateMatch) {
    const dt = new Date(dateMatch[1]);
    if (!Number.isNaN(dt.getTime())) {
      parsedDate = dt.toISOString().slice(0, 10);
    }
  }

  const items: Array<{ name: string; price: number }> = [];
  for (const line of lines.slice(1, 20)) {
    if (/subtotal|total|tax|gst|cgst|sgst|discount|change|visa|mastercard|upi/i.test(line)) continue;
    const itemMatch = line.match(/^(.+?)\s+(?:[$₹€£]|Rs\.?)?\s*([\d,]+\.\d{2})$/i);
    if (itemMatch) {
      items.push({
        name: itemMatch[1].trim().slice(0, 40),
        price: parseFloat(itemMatch[2].replace(/,/g, "")),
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
    confidence: amount > 0 ? 0.78 : 0.3,
    rawText,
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
  let visionErrorNote = "";

  // Step 1: If Groq Vision is configured and an image is supplied, try multimodal extraction directly
  if (groq && input.imageBase64 && !rawText) {
    const dataUrl = input.imageBase64.startsWith("data:")
      ? input.imageBase64
      : `data:image/jpeg;base64,${input.imageBase64}`;

    for (const visionModel of getVisionModels()) {
      for (const useJsonMode of [true, false]) {
        try {
          const completion = await groq.chat.completions.create({
            model: visionModel,
            temperature: 0.1,
            ...(useJsonMode ? { response_format: { type: "json_object" as const } } : {}),
            messages: [
              {
                role: "system",
                content: `You are a high-accuracy bill and receipt OCR engine. First transcribe ALL text on the bill into rawText, then extract structured JSON with these exact keys:
- rawText: string (full transcribed receipt text)
- merchantName: string
- amount: number (the FINAL grand total / net payable / amount paid after taxes & discounts, as a plain number with no currency symbol, e.g. 42.50)
- date: string (YYYY-MM-DD)
- category: string (exactly one of: ${ALLOWED_CATEGORY_NAMES.join(", ")})
- description: string (short 3-6 word summary)
- items: array of { name: string, price: number }
- confidence: number (0 to 1)
Return ONLY valid JSON.`,
              },
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: "Read this bill/receipt image carefully and return the JSON object. Make sure `amount` captures the final total payable price.",
                  },
                  { type: "image_url", image_url: { url: dataUrl } },
                ],
              },
            ],
          });

          const content = completion.choices[0]?.message?.content || "{}";
          const parsedJson = extractJsonObjectFromText(content);
          const validated = ReceiptSchema.parse(parsedJson);
          const transcribed = validated.rawText?.trim() || "Transcribed via Groq Vision";

          // Recover total if vision returned 0 despite transcribing prices or line items
          let finalAmount = validated.amount;
          if (finalAmount <= 0 && validated.items.length > 0) {
            finalAmount = Number(
              validated.items.reduce((sum, i) => sum + i.price, 0).toFixed(2)
            );
          }
          if (finalAmount <= 0 && transcribed.length > 10) {
            const recovered = deterministicParseReceipt(transcribed);
            if (recovered.amount > 0) {
              finalAmount = recovered.amount;
            }
          }

          return {
            merchantName: validated.merchantName,
            amount: finalAmount,
            date: validated.date,
            category: normalizeCategory(validated.category),
            description: validated.description,
            items: validated.items,
            confidence: finalAmount > 0 ? validated.confidence : Math.min(validated.confidence, 0.4),
            rawText: transcribed,
            ocrEngine: "GROQ_VISION",
            llmModel: visionModel,
            latencyMs: Math.round(performance.now() - started),
            ...(finalAmount <= 0
              ? {
                  warning:
                    "Groq Vision transcribed the receipt, but no final total price could be identified cleanly. Please review the transcribed text or enter the amount manually.",
                }
              : {}),
          };
        } catch (err) {
          visionErrorNote = err instanceof Error ? err.message : "Groq Vision call failed";
          console.warn(`[Groq Vision ${visionModel} jsonMode=${useJsonMode}] failed:`, visionErrorNote);
        }
      }
    }
  } else if (!groq && input.imageBase64 && !rawText) {
    visionErrorNote = "GROQ_API_KEY is not configured in environment variables.";
  }

  // Step 2: Run local Tesseract.js OCR if image provided and rawText is still empty
  if (input.imageBase64 && !rawText) {
    try {
      rawText = (await runTesseractOcr(input.imageBase64)).trim();
      ocrEngine = "TESSERACT_OCR";
    } catch (err) {
      const tessErr = err instanceof Error ? err.message : "Tesseract OCR failed";
      console.warn("[Tesseract OCR] failed:", tessErr);
      rawText = "";
    }
  }

  if (!rawText) {
    return {
      merchantName: input.fileName.replace(/\.[^.]+$/, "") || "Unreadable Receipt",
      amount: 0,
      date: new Date().toISOString().slice(0, 10),
      category: "Other",
      description: `Could not extract text from ${input.fileName}`,
      items: [],
      confidence: 0,
      rawText: "",
      ocrEngine: "OCR_FAILED",
      llmModel: "none",
      latencyMs: Math.round(performance.now() - started),
      warning:
        visionErrorNote ||
        "Could not read text from this image. Ensure GROQ_API_KEY is set and upload a clear JPG/PNG under 4MB.",
    };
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
merchantName (string), amount (number - final total payable without currency symbols), date (YYYY-MM-DD), category (exactly one of: ${ALLOWED_CATEGORY_NAMES.join(", ")}), description (short summary), items (array of {name: string, price: number}), confidence (0..1).`,
          },
          {
            role: "user",
            content: `Parse this receipt OCR text:\n\n${rawText}`,
          },
        ],
      });

      const content = completion.choices[0]?.message?.content || "{}";
      const validated = ReceiptSchema.parse(extractJsonObjectFromText(content));
      let finalAmount = validated.amount;
      if (finalAmount <= 0) {
        finalAmount = deterministicParseReceipt(rawText).amount;
      }

      return {
        merchantName: validated.merchantName,
        amount: finalAmount,
        date: validated.date,
        category: normalizeCategory(validated.category),
        description: validated.description,
        items: validated.items,
        confidence: validated.confidence,
        rawText,
        ocrEngine,
        llmModel: textModel,
        latencyMs: Math.round(performance.now() - started),
        ...(visionErrorNote ? { warning: `Groq Vision fallback (${visionErrorNote})` } : {}),
      };
    } catch (err) {
      console.warn("[Groq Text Model] failed:", err instanceof Error ? err.message : err);
    }
  }

  const fallback = deterministicParseReceipt(rawText);
  return {
    merchantName: fallback.merchantName,
    amount: fallback.amount,
    date: fallback.date,
    category: fallback.category,
    description: fallback.description,
    items: fallback.items,
    confidence: fallback.confidence,
    rawText,
    ocrEngine,
    llmModel: "deterministic-parser-fallback",
    latencyMs: Math.round(performance.now() - started),
    ...(visionErrorNote ? { warning: visionErrorNote } : {}),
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
