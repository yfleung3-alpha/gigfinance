"use client";

/**
 * Dashboard Page — main overview of financial health
 */

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// ─── Types ───────────────────────────────────────────────────────────────────

interface QuarterDeadline {
  quarter: number;
  periodLabel: string;
  deadline: string;
  daysRemaining: number;
  isPast: boolean;
}

interface RecentTransaction {
  id: string;
  type: "income" | "expense";
  amount: number;
  label: string;
  category?: string;
  date: string;
}

interface MonthlyIncome {
  month: number;
  monthLabel: string;
  total: number;
}

interface DashboardData {
  ytdIncome: number;
  ytdExpenses: number;
  netIncome: number;
  estimatedAnnualTax: number;
  quarterlyPayment: number;
  taxJar: number;
  taxJarProgress: number;
  totalTaxPaymentsMade: number;
  safeToSpend: number;
  monthlyIncome: MonthlyIncome[];
  quarterDeadlines: QuarterDeadline[];
  recentTransactions: RecentTransaction[];
  insights: string[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(n);
}

function deadlineBadgeClass(days: number, isPast: boolean): string {
  if (isPast) return "bg-slate-700 text-slate-400";
  if (days <= 10) return "bg-red-500/20 text-red-400";
  if (days <= 30) return "bg-yellow-500/20 text-yellow-400";
  return "bg-emerald-500/20 text-emerald-400";
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dashboard", { headers: { "ngrok-skip-browser-warning": "true" } })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error);
        setData(d);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-slate-400 animate-pulse">Loading dashboard…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg bg-red-900/20 border border-red-800 p-6 text-red-400">
        <p className="font-semibold">Error loading dashboard</p>
        <p className="text-sm mt-1">{error}</p>
        <p className="text-sm mt-2 text-slate-400">
          Click &ldquo;Seed Demo Data&rdquo; in the sidebar to populate sample data, then refresh.
        </p>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-white">Dashboard</h2>

      {/* ─── Hero Row ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Safe to Spend */}
        <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
          <p className="text-sm text-slate-400 mb-1">Safe to Spend</p>
          <p className="text-4xl font-bold text-emerald-400">{fmt(data.safeToSpend)}</p>
          <p className="text-xs text-slate-500 mt-2">After taxes and business expenses</p>
        </div>

        {/* Tax Jar */}
        <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
          <p className="text-sm text-slate-400 mb-1">Tax Jar 🫙</p>
          <p className="text-4xl font-bold text-yellow-400">{fmt(data.taxJar)}</p>
          <div className="mt-3">
            <div className="flex justify-between text-xs text-slate-500 mb-1">
              <span>{data.taxJarProgress}% funded</span>
              <span>Goal: {fmt(data.estimatedAnnualTax / 12 * (new Date().getMonth() + 1))}</span>
            </div>
            <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-yellow-400 rounded-full transition-all"
                style={{ width: `${Math.min(100, data.taxJarProgress)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ─── Stats Row ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "YTD Income", value: fmt(data.ytdIncome), color: "text-white" },
          { label: "YTD Expenses", value: fmt(data.ytdExpenses), color: "text-red-400" },
          { label: "Net Income", value: fmt(data.netIncome), color: "text-white" },
          { label: "Est. Annual Tax", value: fmt(data.estimatedAnnualTax), color: "text-yellow-400" },
        ].map(({ label, value, color }) => (
          <div key={label} className="rounded-xl bg-[#1e293b] border border-slate-700 p-4">
            <p className="text-xs text-slate-400 mb-1">{label}</p>
            <p className={`text-xl font-semibold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* ─── Monthly Income Chart ───────────────────────────────────────── */}
      <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
        <h3 className="text-base font-semibold text-white mb-4">Monthly Income (2025)</h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={data.monthlyIncome} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="monthLabel" tick={{ fill: "#94a3b8", fontSize: 12 }} />
            <YAxis
              tick={{ fill: "#94a3b8", fontSize: 12 }}
              tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
            />
            <Tooltip
              formatter={(v) => [fmt(Number(v)), "Income"]}
              contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
              labelStyle={{ color: "#94a3b8" }}
            />
            <Bar dataKey="total" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ─── Bottom Grid ────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Quarterly Deadlines */}
        <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
          <h3 className="text-base font-semibold text-white mb-4">Quarterly Deadlines</h3>
          <div className="space-y-3">
            {data.quarterDeadlines.map((q) => (
              <div key={q.quarter} className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-white font-medium">Q{q.quarter} — {q.periodLabel}</p>
                  <p className="text-xs text-slate-400">
                    Due: {new Date(q.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </p>
                </div>
                <span
                  className={`text-xs px-2 py-1 rounded-full font-medium ${deadlineBadgeClass(
                    q.daysRemaining,
                    q.isPast
                  )}`}
                >
                  {q.isPast ? "Past" : `${q.daysRemaining}d`}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
          <h3 className="text-base font-semibold text-white mb-4">Recent Transactions</h3>
          <div className="space-y-2">
            {data.recentTransactions.slice(0, 8).map((tx) => (
              <div key={tx.id} className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`shrink-0 text-xs px-1.5 py-0.5 rounded font-medium ${
                      tx.type === "income"
                        ? "bg-emerald-500/20 text-emerald-400"
                        : "bg-red-500/20 text-red-400"
                    }`}
                  >
                    {tx.type === "income" ? "INC" : "EXP"}
                  </span>
                  <span className="text-sm text-slate-300 truncate">{tx.label}</span>
                </div>
                <div className="text-right ml-4 shrink-0">
                  <p
                    className={`text-sm font-medium ${
                      tx.type === "income" ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {fmt(tx.amount)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(tx.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ─── AI Insights ────────────────────────────────────────────────── */}
      {data.insights.length > 0 && (
        <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
          <h3 className="text-base font-semibold text-white mb-4">💡 AI Insights</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.insights.map((insight, i) => (
              <div
                key={i}
                className="rounded-lg bg-slate-800/50 border border-slate-700 p-4 text-sm text-slate-300 leading-relaxed"
              >
                {insight}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
