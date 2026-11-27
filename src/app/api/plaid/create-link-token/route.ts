import { NextResponse } from "next/server";
import { createPlaidLinkToken, SANDBOX_INSTITUTIONS } from "@/lib/plaid";
import { requireAuthenticatedUser } from "@/lib/request-auth";

export async function POST() {
  const { user, response } = await requireAuthenticatedUser();
  if (!user) return response!;

  try {
    const tokenData = await createPlaidLinkToken(user.id);
    return NextResponse.json({
      ...tokenData,
      sandboxInstitutions: SANDBOX_INSTITUTIONS.map((i) => ({
        institutionId: i.institutionId,
        institutionName: i.institutionName,
        accountsCount: i.accounts.length,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create Plaid link token" },
      { status: 500 }
    );
  }
}
