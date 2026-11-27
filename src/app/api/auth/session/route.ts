import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  clearSessionCookie,
  getSessionFromCookies,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import {
  authenticateOrRegisterUser,
  getOrCreateDemoUser,
  getUserById,
} from "@/lib/store";

const AuthBodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("demo") }),
  z.object({
    action: z.literal("login"),
    email: z.string().email(),
    password: z.string().min(4),
  }),
  z.object({
    action: z.literal("register"),
    email: z.string().email(),
    password: z.string().min(6),
    name: z.string().min(1).max(60).optional(),
  }),
]);

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ user: null });
  }
  const user = await getUserById(session.userId);
  return NextResponse.json({ user });
}

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = AuthBodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid auth request" },
        { status: 400 }
      );
    }

    const body = parsed.data;
    if (body.action === "demo") {
      const demoUser = await getOrCreateDemoUser();
      const token = await signSessionToken({
        userId: demoUser.id,
        email: demoUser.email,
        name: demoUser.name,
      });
      await setSessionCookie(token);
      return NextResponse.json({ user: demoUser });
    }

    const result = await authenticateOrRegisterUser({
      mode: body.action,
      email: body.email,
      password: body.password,
      name: body.action === "register" ? body.name : undefined,
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    if (body.action === "login") {
      const valid = await verifyPassword(body.password, result.user.passwordHash);
      if (!valid && !result.user.isDemo) {
        return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
      }
    }

    const token = await signSessionToken({
      userId: result.user.id,
      email: result.user.email,
      name: result.user.name,
    });
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        isDemo: result.user.isDemo,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Authentication failed" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
