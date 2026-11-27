"use client";

import React, { useState } from "react";
import { FileText, Loader2, ScanLine, Sparkles, Upload, X } from "lucide-react";
import type { AccountDTO, ReceiptExtractionResult } from "@/lib/types";

interface ReceiptScannerModalProps {
  open: boolean;
  onClose: () => void;
  accounts: AccountDTO[];
  activeAccountId: string | null;
  onSaved: () => Promise<void>;
}

const SAMPLE_RECEIPT_TEXT = `WHOLE FOODS MARKET #1024
270 Greenwich St, New York, NY
Date: ${new Date().toISOString().slice(0, 10)}
Organic Avocados         $6.49
Wild Salmon Fillet      $18.90
Almond Milk Unsweetened  $4.29
Sourdough Loaf           $5.50
Subtotal                $35.18
Tax                      $2.81
TOTAL                   $37.99
VISA **** 1009`;

async function compressReceiptImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Failed to read image"));
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.readAsDataURL(file);
  });

  // Resize large photos to <=1600px JPEG so base64 stays well below Groq Vision's 4MB limit
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function ReceiptScannerModal({
  open,
  onClose,
  accounts,
  activeAccountId,
  onSaved,
}: ReceiptScannerModalProps) {
  const [fileName, setFileName] = useState("sample-receipt.txt");
  const [imageBase64, setImageBase64] = useState<string>("");
  const [rawText, setRawText] = useState<string>("");
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    activeAccountId || accounts[0]?.id || ""
  );
  const [editableAmount, setEditableAmount] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReceiptExtractionResult | null>(null);

  if (!open) return null;

  const targetAccountId = selectedAccountId || activeAccountId || accounts[0]?.id || "";

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setRawText("");
    setResult(null);
    setEditableAmount("");
    setError(null);

    try {
      const compressed = await compressReceiptImage(file);
      setImageBase64(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load image");
    }
  }

  async function handleAnalyze(autoCreate = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/scan-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName,
          imageBase64: imageBase64 || undefined,
          rawText: rawText || undefined,
          autoCreateTransaction: autoCreate,
          accountId: targetAccountId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Scan failed");
      setResult(data.extraction);
      setEditableAmount(
        data.extraction.amount > 0 ? String(data.extraction.amount.toFixed(2)) : ""
      );
      if (autoCreate && data.transaction) {
        await onSaved();
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to scan receipt");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveTransaction() {
    if (!result || !targetAccountId) return;
    const parsedAmount = parseFloat(editableAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid price greater than 0 before posting.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: targetAccountId,
          amount: parsedAmount,
          type: "EXPENSE",
          category: result.category,
          merchantName: result.merchantName,
          description: result.description,
          date: new Date(result.date).toISOString(),
          aiCategorized: true,
          aiConfidence: result.confidence,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save transaction");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#0e1526] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <ScanLine className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                AI Receipt Scanner (OCR + Groq Llama 3)
              </h2>
              <p className="text-xs text-slate-400">
                Upload a receipt image or test with raw OCR text to auto-extract &amp; categorize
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

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-4 text-center transition hover:border-emerald-500/60">
              <Upload className="mb-2 h-6 w-6 text-emerald-400" />
              <span className="text-xs font-medium text-slate-200">
                {imageBase64 ? `Loaded: ${fileName}` : "Upload Receipt Image (PNG/JPG)"}
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500">
                Runs Groq Vision / Tesseract OCR
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">Or Paste OCR Text</span>
                <button
                  type="button"
                  onClick={() => {
                    setImageBase64("");
                    setFileName("whole-foods-receipt.txt");
                    setRawText(SAMPLE_RECEIPT_TEXT);
                  }}
                  className="flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
                >
                  <FileText className="h-3 w-3" />
                  Load Sample Receipt
                </button>
              </div>
              <textarea
                rows={6}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  setImageBase64("");
                }}
                placeholder="Paste raw receipt text here..."
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Target Account
              </label>
              <select
                value={targetAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.type})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={loading || (!imageBase64 && !rawText.trim())}
              onClick={() => handleAnalyze(false)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {loading ? "Extracting with OCR + Groq..." : "Analyze Receipt"}
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            {result ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-semibold text-emerald-400">
                    Structured Extraction
                  </span>
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                    {result.ocrEngine} · {result.latencyMs}ms
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <div className="text-slate-500">Merchant</div>
                    <div className="font-medium text-slate-100">{result.merchantName}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Total Price</div>
                    <input
                      type="number"
                      step="0.01"
                      value={editableAmount}
                      onChange={(e) => setEditableAmount(e.target.value)}
                      placeholder="0.00"
                      className="tabular-nums mt-0.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-rose-400 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <div className="text-slate-500">AI Category</div>
                    <div className="font-medium text-indigo-300">{result.category}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Confidence</div>
                    <div className="tabular-nums font-medium text-emerald-400">
                      {Math.round(result.confidence * 100)}%
                    </div>
                  </div>
                </div>

                {result.warning && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                    {result.warning}
                  </div>
                )}

                {result.items.length > 0 && (
                  <div>
                    <div className="mb-1 text-[11px] font-medium text-slate-400">Line Items</div>
                    <div className="max-h-24 space-y-1 overflow-y-auto rounded-lg bg-slate-900/80 p-2 text-[11px]">
                      {result.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-slate-300">
                          <span className="truncate pr-2">{item.name}</span>
                          <span className="tabular-nums text-slate-400">
                            ${item.price.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {result.rawText && (
                  <details className="text-[11px] text-slate-400">
                    <summary className="cursor-pointer hover:text-slate-200">
                      View Transcribed OCR Text
                    </summary>
                    <pre className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-900/80 p-2 font-mono text-[10px] text-slate-300">
                      {result.rawText}
                    </pre>
                  </details>
                )}

                <div className="text-[10px] text-slate-500">Model: {result.llmModel}</div>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center text-xs text-slate-500">
                <Sparkles className="mb-2 h-6 w-6 text-slate-600" />
                Run extraction to preview structured JSON fields, confidence score, and line items.
              </div>
            )}

            {error && (
              <div className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            {result && (
              <button
                type="button"
                disabled={saving || !targetAccountId}
                onClick={handleSaveTransaction}
                className="mt-4 w-full rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Post Expense to Account"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
