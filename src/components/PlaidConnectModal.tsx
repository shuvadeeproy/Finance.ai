"use client";

import React, { useEffect, useState } from "react";
import { Building2, CheckCircle2, Loader2, ShieldCheck, X } from "lucide-react";
import { usePlaidLink } from "react-plaid-link";

interface SandboxInstitution {
  institutionId: string;
  institutionName: string;
  accountsCount: number;
}

interface PlaidConnectModalProps {
  open: boolean;
  onClose: () => void;
  onConnected: () => Promise<void>;
}

function LivePlaidLauncher({
  linkToken,
  onSuccessToken,
}: {
  linkToken: string;
  onSuccessToken: (publicToken: string, institutionName?: string) => Promise<void>;
}) {
  const { open, ready } = usePlaidLink({
    token: linkToken,
    onSuccess: (publicToken, metadata) => {
      void onSuccessToken(publicToken, metadata.institution?.name);
    },
  });

  return (
    <button
      type="button"
      disabled={!ready}
      onClick={() => open()}
      className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
    >
      {ready ? "Launch Plaid Link" : "Preparing Plaid Link..."}
    </button>
  );
}

export function PlaidConnectModal({ open, onClose, onConnected }: PlaidConnectModalProps) {
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"PLAID_LIVE" | "PLAID_SANDBOX_SIMULATOR" | null>(null);
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [institutions, setInstitutions] = useState<SandboxInstitution[]>([]);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetch("/api/plaid/create-link-token", { method: "POST" })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data.error) throw new Error(data.error);
        setMode(data.mode);
        setLinkToken(data.linkToken);
        setInstitutions(data.sandboxInstitutions || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Unable to initialize Plaid");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  async function exchangeToken(payload: {
    publicToken?: string;
    institutionId?: string;
    institutionName?: string;
  }) {
    setSubmittingId(payload.institutionId || "live");
    setError(null);
    try {
      const res = await fetch("/api/plaid/exchange-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Exchange failed");
      await onConnected();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect bank");
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0e1526] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-100">Connect Bank via Plaid</h2>
              <p className="text-xs text-slate-400">
                Encrypted token exchange &amp; cursor-based transaction sync
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-xs text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Creating Plaid Link session...
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                {mode === "PLAID_LIVE" ? (
                  <span>Plaid Live/Sandbox API keys detected. Launch official Plaid Link below.</span>
                ) : (
                  <span>
                    <strong>Plaid Sandbox Simulator:</strong> Add <code>PLAID_CLIENT_ID</code> &amp;{" "}
                    <code>PLAID_SECRET</code> for live Plaid Link, or select a sandbox bank below.
                  </span>
                )}
              </div>
            </div>

            {mode === "PLAID_LIVE" && linkToken ? (
              <LivePlaidLauncher
                linkToken={linkToken}
                onSuccessToken={(publicToken, institutionName) =>
                  exchangeToken({ publicToken, institutionName })
                }
              />
            ) : (
              <div className="space-y-2">
                {institutions.map((inst) => (
                  <button
                    key={inst.institutionId}
                    type="button"
                    disabled={submittingId !== null}
                    onClick={() =>
                      exchangeToken({
                        publicToken: `public-sandbox-sim-${inst.institutionId}`,
                        institutionId: inst.institutionId,
                        institutionName: inst.institutionName,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 text-left transition hover:border-emerald-500/50 hover:bg-slate-900 disabled:opacity-50"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        {inst.institutionName}
                      </div>
                      <div className="text-xs text-slate-400">
                        {inst.accountsCount} account(s) + sample sync transactions
                      </div>
                    </div>
                    {submittingId === inst.institutionId ? (
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-slate-500" />
                    )}
                  </button>
                ))}
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
