import React from "react";
import { getSessionFromCookies } from "@/lib/auth";
import { getAccountOverviewUncached, getCronLogsRecord, getUserById } from "@/lib/store";
import { AuthCard } from "@/components/AuthCard";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSessionFromCookies();
  const user = session ? await getUserById(session.userId) : null;

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070b14] px-4">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-lg font-bold text-slate-950">
            W
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Welth Dashboard</h1>
          <p className="mt-1 text-xs text-slate-400">
            Sign in or launch the pre-seeded demo workspace in one click.
          </p>
        </div>
        <AuthCard redirectTo="/dashboard" />
      </div>
    );
  }

  const [initialOverview, initialCronLogs] = await Promise.all([
    getAccountOverviewUncached(user.id, null),
    getCronLogsRecord(),
  ]);

  return (
    <DashboardClient
      user={user}
      initialOverview={initialOverview}
      initialCronLogs={initialCronLogs}
    />
  );
}
