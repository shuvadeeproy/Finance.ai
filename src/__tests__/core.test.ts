import test from "node:test";
import assert from "node:assert/strict";
import { encryptSecret, decryptSecret, safeCompare } from "../lib/crypto";
import { inferCategoryFromText } from "../lib/categories";
import { getOrSetUserCache, invalidateUserCache, userCacheTag } from "../lib/cache";
import { coercePriceNumber, extractReceiptWithOcrAndGroq } from "../lib/ai";
import { runBudgetAlertsJob, runRecurringTransactionsJob } from "../lib/cron-jobs";

test("Price coercion handles currency symbols and formatted strings", () => {
  assert.equal(coercePriceNumber("$1,249.50"), 1249.5);
  assert.equal(coercePriceNumber("₹845.00"), 845);
  assert.equal(coercePriceNumber("Rs. 320.75"), 320.75);
  assert.equal(coercePriceNumber(null), 0);
});

test("AES-256-GCM encryption roundtrip preserves Plaid access tokens", () => {
  const token = "access-sandbox-8f2c1b0a-4d3e-9a12";
  const encrypted = encryptSecret(token);
  assert.notEqual(encrypted, token);
  assert.equal(encrypted.split(":").length, 3);
  assert.equal(decryptSecret(encrypted), token);
  assert.equal(safeCompare("secret-1", "secret-1"), true);
  assert.equal(safeCompare("secret-1", "secret-2"), false);
});

test("Category inference classifies merchants accurately", () => {
  assert.equal(inferCategoryFromText("Whole Foods Market #1024", "EXPENSE"), "Groceries");
  assert.equal(inferCategoryFromText("Acme Corp Payroll Direct Deposit", "INCOME"), "Salary");
  assert.equal(inferCategoryFromText("ConEdison Electric Bill", "EXPENSE"), "Utilities");
});

test("Per-user Edge cache isolates keys and invalidates by user tag", async () => {
  let loaderCalls = 0;
  const first = await getOrSetUserCache(
    "test:userA:overview",
    [userCacheTag("userA")],
    60,
    async () => {
      loaderCalls++;
      return { balance: 1200 };
    }
  );
  assert.equal(first.cacheStatus, "MISS");
  assert.equal(first.data.balance, 1200);

  const second = await getOrSetUserCache(
    "test:userA:overview",
    [userCacheTag("userA")],
    60,
    async () => {
      loaderCalls++;
      return { balance: 9999 };
    }
  );
  assert.equal(second.cacheStatus, "HIT");
  assert.equal(second.data.balance, 1200);
  assert.equal(loaderCalls, 1);

  await invalidateUserCache("userA");

  const third = await getOrSetUserCache(
    "test:userA:overview",
    [userCacheTag("userA")],
    60,
    async () => {
      loaderCalls++;
      return { balance: 1500 };
    }
  );
  assert.equal(third.cacheStatus, "MISS");
  assert.equal(third.data.balance, 1500);
  assert.equal(loaderCalls, 2);
});

test("OCR + receipt extraction pipeline parses merchant, items, total, and category", async () => {
  const result = await extractReceiptWithOcrAndGroq({
    fileName: "trader-joes.txt",
    rawText: `TRADER JOE'S #201\nDate: 2026-11-20\nOrganic Bananas $2.99\nCold Brew Coffee $4.49\nTOTAL $7.48`,
  });

  assert.equal(result.merchantName, "TRADER JOE'S #201");
  assert.equal(result.amount, 7.48);
  assert.equal(result.category, "Groceries");
  assert.equal(result.date, "2026-11-20");
  assert.ok(result.items.length >= 2);
});

test("Serverless cron runners process due recurring items and check budgets", async () => {
  const recurring = await runRecurringTransactionsJob();
  assert.equal(recurring.jobName, "recurring-transactions");
  assert.equal(recurring.status, "SUCCESS");
  assert.ok(recurring.processedCount >= 1);

  const budgetRes = await runBudgetAlertsJob();
  assert.equal(budgetRes.jobName, "budget-alerts");
  assert.equal(budgetRes.status, "SUCCESS");
});
