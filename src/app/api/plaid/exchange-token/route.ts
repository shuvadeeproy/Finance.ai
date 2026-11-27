import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/request-auth";
import { linkPlaidInstitution } from "@/lib/store";

const ExchangeSchema = z.object({
  publicToken: z.string().optional(),
  institutionId: z.string().optional(),
  institutionName: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  try {
    const body = await req.json();
    const parsed = ExchangeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid Plaid exchange payload" }, { status: 400 });
    }

    const result = await linkPlaidInstitution({
      userId: user.id,
      ...parsed.data,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to link institution" },
      { status: 500 }
    );
  }
}
