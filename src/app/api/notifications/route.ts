import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/request-auth";
import { markNotificationsReadRecord } from "@/lib/store";

export async function PATCH() {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  await markNotificationsReadRecord(user.id);
  return NextResponse.json({ ok: true });
}
