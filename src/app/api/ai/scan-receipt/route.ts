import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { extractReceiptWithOcrAndGroq } from "@/lib/ai";
import { requireAuthenticatedUser } from "@/lib/request-auth";
import { createTransactionRecord, saveReceiptScanRecord } from "@/lib/store";

const ScanSchema = z.object({
  fileName: z.string().default("receipt.png"),
  imageBase64: z.string().optional(),
  rawText: z.string().optional(),
  autoCreateTransaction: z.boolean().optional(),
  accountId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  try {
    const body = await req.json();
    const parsed = ScanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid receipt payload" }, { status: 400 });
    }

    const { fileName, imageBase64, rawText, autoCreateTransaction, accountId } = parsed.data;
    if (!imageBase64 && !rawText) {
      return NextResponse.json(
        { error: "Provide either a receipt image or OCR text." },
        { status: 400 }
      );
    }

    const extraction = await extractReceiptWithOcrAndGroq({
      imageBase64,
      rawText,
      fileName,
    });

    let createdTransaction = null;
    if (autoCreateTransaction && accountId && extraction.amount > 0) {
      createdTransaction = await createTransactionRecord(user.id, {
        accountId,
        amount: extraction.amount,
        type: "EXPENSE",
        category: extraction.category,
        merchantName: extraction.merchantName,
        description: extraction.description,
        date: new Date(extraction.date).toISOString(),
        aiCategorized: true,
        aiConfidence: extraction.confidence,
      });
    }

    await saveReceiptScanRecord(user.id, fileName, extraction, createdTransaction?.id);

    return NextResponse.json({
      extraction,
      transaction: createdTransaction,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Receipt scan failed" },
      { status: 500 }
    );
  }
}
