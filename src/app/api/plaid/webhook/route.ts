import { NextRequest, NextResponse } from "next/server";
import { isDatabaseConfigured, prisma } from "@/lib/prisma";
import { syncPlaidItemById } from "@/lib/store";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      webhook_type?: string;
      webhook_code?: string;
      item_id?: string;
    };

    const webhookType = body.webhook_type;
    const webhookCode = body.webhook_code;
    const itemId = body.item_id;

    if (!webhookType || !itemId) {
      return NextResponse.json({ error: "Invalid Plaid webhook payload" }, { status: 400 });
    }

    if (
      webhookType === "TRANSACTIONS" &&
      ["SYNC_UPDATES_AVAILABLE", "INITIAL_UPDATE", "HISTORICAL_UPDATE", "DEFAULT_UPDATE"].includes(
        webhookCode || ""
      ) &&
      isDatabaseConfigured()
    ) {
      const item = await prisma.plaidItem.findUnique({ where: { itemId } });
      if (item) {
        const synced = await syncPlaidItemById(item.id);
        return NextResponse.json({ received: true, synced });
      }
    }

    return NextResponse.json({ received: true, synced: 0 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook processing failed" },
      { status: 500 }
    );
  }
}
