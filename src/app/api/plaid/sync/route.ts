import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/request-auth";
import { syncAllPlaidForUser } from "@/lib/store";

export async function POST() {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  try {
    const result = await syncAllPlaidForUser(user.id);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Plaid sync failed" },
      { status: 500 }
    );
  }
}
