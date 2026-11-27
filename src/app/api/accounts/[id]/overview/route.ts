import { NextRequest, NextResponse } from "next/server";
import {
  accountCacheTag,
  getOrSetUserCache,
  PRIVATE_CACHE_HEADERS,
  userCacheTag,
} from "@/lib/cache";
import { requireAuthenticatedUser } from "@/lib/request-auth";
import { getAccountOverviewUncached, setDefaultAccountRecord } from "@/lib/store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  const { id } = await context.params;
  const cacheKey = `overview:${user.id}:${id}`;

  const cached = await getOrSetUserCache(
    cacheKey,
    [userCacheTag(user.id), accountCacheTag(user.id, id)],
    60,
    () => getAccountOverviewUncached(user.id, id)
  );

  return NextResponse.json(
    {
      ...cached.data,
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

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  const { id } = await context.params;
  await setDefaultAccountRecord(user.id, id);
  return NextResponse.json({ ok: true });
}
