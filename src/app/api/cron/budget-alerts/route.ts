import { NextRequest, NextResponse } from "next/server";
import { verifyCronRequest } from "@/lib/cron-auth";
import { runBudgetAlertsJob } from "@/lib/cron-jobs";

export async function GET(req: NextRequest) {
  const denied = verifyCronRequest(req);
  if (denied) return denied;

  const result = await runBudgetAlertsJob();
  return NextResponse.json(result);
}
