import { NextRequest, NextResponse } from "next/server";
import { verifyCronRequest } from "@/lib/cron-auth";
import { runRecurringTransactionsJob } from "@/lib/cron-jobs";

export async function GET(req: NextRequest) {
  const denied = verifyCronRequest(req);
  if (denied) return denied;

  const result = await runRecurringTransactionsJob();
  return NextResponse.json(result);
}
