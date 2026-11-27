import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/request-auth";
import { updateBudgetRecord } from "@/lib/store";

const BudgetSchema = z.object({
  amount: z.number().positive(),
  alertThreshold: z.number().min(0.1).max(1).optional(),
});

export async function PUT(req: NextRequest) {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  try {
    const body = await req.json();
    const parsed = BudgetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid budget amount" },
        { status: 400 }
      );
    }

    const budget = await updateBudgetRecord(
      user.id,
      parsed.data.amount,
      parsed.data.alertThreshold ?? 0.8
    );
    return NextResponse.json({ budget });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update budget" },
      { status: 500 }
    );
  }
}
