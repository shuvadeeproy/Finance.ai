import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getOrSetUserCache,
  PRIVATE_CACHE_HEADERS,
  userCacheTag,
} from "@/lib/cache";
import { requireAuthenticatedUser } from "@/lib/request-auth";
import { createAccountRecord, getAccountOverviewUncached } from "@/lib/store";

const CreateAccountSchema = z.object({
  name: z.string().min(2).max(60),
  type: z.enum(["CHECKING", "SAVINGS", "CREDIT", "INVESTMENT"]),
  currentBalance: z.number(),
  color: z.string().optional(),
  isDefault: z.boolean().optional(),
});

export async function GET() {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  const cached = await getOrSetUserCache(
    `accounts:list:${user.id}`,
    [userCacheTag(user.id)],
    60,
    () => getAccountOverviewUncached(user.id, "all")
  );

  return NextResponse.json(
    {
      accounts: cached.data.accounts,
      cache: {
        status: cached.cacheStatus,
        layer: cached.cacheLayer,
        latencyMs: cached.latencyMs,
      },
    },
    {
      headers: {
        ...PRIVATE_CACHE_HEADERS,
        "X-Cache": cached.cacheStatus,
        "X-Cache-Layer": cached.cacheLayer,
        "X-Cache-Latency-Ms": String(cached.latencyMs),
      },
    }
  );
}

export async function POST(req: NextRequest) {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  try {
    const body = await req.json();
    const parsed = CreateAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid account input" },
        { status: 400 }
      );
    }

    const account = await createAccountRecord(user.id, parsed.data);
    return NextResponse.json({ account }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create account" },
      { status: 500 }
    );
  }
}
