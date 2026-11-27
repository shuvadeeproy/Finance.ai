import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  runBudgetAlertsJob,
  runMonthlyInsightsJob,
  runPlaidSyncJob,
  runRecurringTransactionsJob,
} from "@/lib/cron-jobs";
import { requireAuthenticatedUser } from "@/lib/request-auth";
import { getCronLogsRecord } from "@/lib/store";

const TriggerSchema = z.object({
  jobName: z.enum([
    "recurring-transactions",
    "budget-alerts",
    "monthly-insights",
    "plaid-sync",
  ]),
});

export async function GET() {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  const logs = await getCronLogsRecord();
  return NextResponse.json({ logs });
}

export async function POST(req: NextRequest) {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  try {
    const body = await req.json();
    const parsed = TriggerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid workflow job name" }, { status: 400 });
    }

    let result;
    switch (parsed.data.jobName) {
      case "recurring-transactions":
        result = await runRecurringTransactionsJob();
        break;
      case "budget-alerts":
        result = await runBudgetAlertsJob();
        break;
      case "monthly-insights":
        result = await runMonthlyInsightsJob();
        break;
      case "plaid-sync":
        result = await runPlaidSyncJob();
        break;
    }

    const logs = await getCronLogsRecord();
    return NextResponse.json({ result, logs });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run workflow" },
      { status: 500 }
    );
  }
}
