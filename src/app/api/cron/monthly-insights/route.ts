import { NextRequest, NextResponse } from "next/server";
import { verifyCronRequest } from "@/lib/cron-auth";
import { runMonthlyInsightsJob } from "@/lib/cron-jobs";

export async function GET(req: NextRequest) {
  const denied = verifyCronRequest(req);
  if (denied) return denied;

  const result = await runMonthlyInsightsJob();
  return NextResponse.json(result);
}
