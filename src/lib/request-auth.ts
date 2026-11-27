import { NextResponse } from "next/server";
import { getSessionFromCookies } from "./auth";
import { getUserById } from "./store";

export async function requireAuthenticatedUser() {
  const session = await getSessionFromCookies();
  if (!session) {
    return { user: null, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const user = await getUserById(session.userId);
  if (!user) {
    return { user: null, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { user, response: null };
}
