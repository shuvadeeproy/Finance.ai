"use client";

import React, { useState } from "react";
import type { CategoryBreakdownItem, DailySeriesPoint } from "@/lib/types";

export function CashflowBarChart({ data }: { data: DailySeriesPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    100,
    ...data.map((d) => Math.max(d.income, d.expense))
  );

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-[#0e1526] p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">21-Day Cashflow Velocity</h3>
          <p className="text-xs text-slate-400">Daily inflows vs. outflows across selected view</p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1.5 text-emerald-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Income
          </span>
          <span className="flex items-center gap-1.5 text-rose-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            Expenses
          </span>
        </div>
      </div>

      <div className="relative h-48 w-full">
        <div className="flex h-40 items-end gap-1.5 border-b border-slate-800 pb-1">
          {data.map((point, idx) => {
            const incHeight = point.income > 0 ? Math.max(6, (point.income / maxVal) * 100) : 0;
            const expHeight = point.expense > 0 ? Math.max(6, (point.expense / maxVal) * 100) : 0;
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={point.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="group relative flex h-full flex-1 items-end justify-center gap-0.5"
              >
                {isHovered && (
                  <div className="pointer-events-none absolute -top-2 left-1/2 z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] shadow-xl">
                    <div className="font-medium text-slate-200">{point.date}</div>
                    <div className="text-emerald-400">+${point.income.toFixed(2)}</div>
                    <div className="text-rose-400">-${point.expense.toFixed(2)}</div>
                  </div>
                )}
                <div
                  style={{ height: `${incHeight}%` }}
                  className="w-1/2 max-w-[10px] rounded-t bg-emerald-500/85 transition-all group-hover:bg-emerald-400"
                />
                <div
                  style={{ height: `${expHeight}%` }}
                  className="w-1/2 max-w-[10px] rounded-t bg-rose-500/85 transition-all group-hover:bg-rose-400"
                />
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-slate-500">
          <span>{data[0]?.date.slice(5)}</span>
          <span>{data[Math.floor(data.length / 2)]?.date.slice(5)}</span>
          <span>{data[data.length - 1]?.date.slice(5)}</span>
        </div>
      </div>
    </div>
  );
}

export function CategoryDonutChart({ data }: { data: CategoryBreakdownItem[] }) {
  const total = data.reduce((sum, d) => sum + d.amount, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const segments = data.reduce<
    Array<CategoryBreakdownItem & { dash: number; offset: number }>
  >((acc, item) => {
    const prevUsed = acc.reduce((sum, s) => sum + s.dash, 0);
    const dash = total > 0 ? (item.amount / total) * circumference : 0;
    acc.push({
      ...item,
      dash,
      offset: circumference - prevUsed,
    });
    return acc;
  }, []);

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-[#0e1526] p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-100">Monthly Spend by Category</h3>
        <p className="text-xs text-slate-400">AI-categorized breakdown for current billing cycle</p>
      </div>

      {data.length === 0 ? (
        <div className="flex h-44 items-center justify-center text-xs text-slate-500">
          No expense transactions recorded this month.
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
            <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#1e293b"
                strokeWidth="16"
              />
              {segments.map((seg) => (
                <circle
                  key={seg.category}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="16"
                  strokeDasharray={`${seg.dash} ${circumference}`}
                  strokeDashoffset={seg.offset}
                />
              ))}
            </svg>
            <div className="absolute text-center">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Spent</div>
              <div className="tabular-nums text-sm font-bold text-slate-100">
                ${total.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
            </div>
          </div>

          <div className="grid w-full grid-cols-1 gap-2">
            {data.slice(0, 5).map((item) => (
              <div key={item.category} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-slate-300">{item.category}</span>
                </div>
                <div className="tabular-nums text-slate-400">
                  <span className="font-medium text-slate-200">${item.amount.toFixed(2)}</span>{" "}
                  <span>({item.percentage}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
