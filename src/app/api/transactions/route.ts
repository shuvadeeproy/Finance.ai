import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/request-auth";
import { createTransactionRecord, deleteTransactionsRecord } from "@/lib/store";

const CreateTransactionSchema = z.object({
  accountId: z.string().min(1),
  amount: z.number().positive(),
  type: z.enum(["INCOME", "EXPENSE"]),
  category: z.string().min(1),
  merchantName: z.string().optional(),
  description: z.string().min(1).max(200),
  date: z.string().min(1),
  isRecurring: z.boolean().optional(),
  recurringInterval: z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]).nullable().optional(),
  aiCategorized: z.boolean().optional(),
  aiConfidence: z.number().min(0).max(1).nullable().optional(),
});

const DeleteTransactionsSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
});

export async function POST(req: NextRequest) {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  try {
    const body = await req.json();
    const parsed = CreateTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid transaction" },
        { status: 400 }
      );
    }
    const transaction = await createTransactionRecord(user.id, parsed.data);
    return NextResponse.json({ transaction }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create transaction" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  try {
    const body = await req.json();
    const parsed = DeleteTransactionsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Provide transaction ids to delete" }, { status: 400 });
    }
    const deletedCount = await deleteTransactionsRecord(user.id, parsed.data.ids);
    return NextResponse.json({ deletedCount });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete transactions" },
      { status: 500 }
    );
  }
}
