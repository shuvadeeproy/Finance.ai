import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateSpendingInsights } from "@/lib/ai";
import { isDatabaseConfigured, prisma } from "@/lib/prisma";
import { requireAuthenticatedUser } from "@/lib/request-auth";
import { getAccountOverviewUncached, saveAiInsightRecord } from "@/lib/store";

const InsightsBodySchema = z.object({
  accountId: z.string().nullable().optional(),
});

export async function POST(req: NextRequest) {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = InsightsBodySchema.safeParse(body);
    const accountId = parsed.success ? parsed.data.accountId ?? null : null;

    const overview = await getAccountOverviewUncached(user.id, accountId);
    const budget = isDatabaseConfigured()
      ? await prisma.budget.findUnique({ where: { userId: user.id } })
      : null;

    const generated = await generateSpendingInsights({
      accountName: overview.account?.name || "All Connected Accounts",
      transactions: overview.transactions,
      budget: budget
        ? {
            id: budget.id,
            userId: budget.userId,
            amount: budget.amount,
            alertThreshold: budget.alertThreshold,
          }
        : {
            id: "budget-effective",
            userId: user.id,
            amount: overview.stats.budgetAmount,
            alertThreshold: 0.8,
          },
    });

    const insight = await saveAiInsightRecord(user.id, accountId, generated);
    return NextResponse.json({ insight });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate AI insights" },
      { status: 500 }
    );
  }
}
