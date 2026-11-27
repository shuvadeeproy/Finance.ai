import { NextRequest, NextResponse } from "next/server";
import { safeCompare } from "./crypto";

export function verifyCronRequest(req: NextRequest): NextResponse | null {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (!configuredSecret) {
    // Allow local dev testing when CRON_SECRET isn't configured
    if (process.env.NODE_ENV !== "production") return null;
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
  }

  const authHeader = req.headers.get("authorization") || "";
  const expected = `Bearer ${configuredSecret}`;
  if (!safeCompare(authHeader, expected)) {
    return NextResponse.json({ error: "Unauthorized cron invocation" }, { status: 401 });
  }
  return null;
}
