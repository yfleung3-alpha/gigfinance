"use client";

/**
 * Expenses Page — Add expenses and view category breakdown
 */

import { useEffect, useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { IRS_EXPENSE_CATEGORIES } from "@/lib/constants";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Expense {
  id: string;
  amount: string | number;
  category: string;
  description: string;
  date: string;
  deductiblePct: string | number;
}

interface ExpenseResponse {
  items: Expense[];
  totalAmount: number;
  totalDeductible: number;
  count: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(n);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function categoryLabel(value: string): string {
  return IRS_EXPENSE_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

function deductibleAmount(amount: number, pct: number): number {
  return Math.round(amount * (pct / 100) * 100) / 100;
}

// Chart colours
const CHART_COLORS = [
  "#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6",
  "#06b6d4", "#ec4899", "#84cc16", "#f97316", "#6366f1",
];

// ─── Component ───────────────────────────────────────────────────────────────

export default function ExpensesPage() {
  const [data, setData] = useState<ExpenseResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Form state
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("OTHER");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(today());
  const [deductiblePct, setDeductiblePct] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function loadExpenses() {
    setFetchError(null);
    try {
      const res = await fetch("/api/expenses", { headers: { "ngrok-skip-browser-warning": "true" } });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Failed to load");
      setData(d);
    } catch (e: unknown) {
      setFetchError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadExpenses();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      // Determine deductiblePct:
      // - HOME_OFFICE: use the entered custom value
      // - MEALS: automatically 50 (backend also enforces this)
      // - others: 100
      let finalPct: number | undefined;
      if (category === "HOME_OFFICE") {
        finalPct = deductiblePct ? parseFloat(deductiblePct) : 100;
      } else if (category === "MEALS") {
        finalPct = 50;
      } else {
        finalPct = undefined; // Let the service default to 100
      }

      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
        body: JSON.stringify({
          amount: parseFloat(amount),
          category,
          description,
          date,
          ...(finalPct !== undefined ? { deductiblePct: finalPct } : {}),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Failed to create expense");

      // Clear form on success
      setAmount("");
      setCategory("OTHER");
      setDescription("");
      setDate(today());
      setDeductiblePct("");
      await loadExpenses();
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  }

  // Build chart data from expense items
  const chartData = (() => {
    if (!data) return [];
    const map = new Map<string, number>();
    for (const item of data.items) {
      const cat = item.category;
      const amt = Number(item.amount);
      map.set(cat, (map.get(cat) ?? 0) + amt);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name: categoryLabel(name), value }))
      .sort((a, b) => b.value - a.value);
  })();

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-white">Expenses</h2>

      {/* ─── Add Expense Form ────────────────────────────────────────────── */}
      <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
        <h3 className="text-base font-semibold text-white mb-4">Add Expense Entry</h3>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Amount */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Amount ($) *</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Category (IRS Schedule C) *</label>
            <select
              required
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setDeductiblePct("");
              }}
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
            >
              {IRS_EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Description *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Adobe Creative Cloud subscription"
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Date */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Date *</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Deductible % — only shown for HOME_OFFICE */}
          {category === "HOME_OFFICE" && (
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">
                Home Office Business Use % (default: 100)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={deductiblePct}
                onChange={(e) => setDeductiblePct(e.target.value)}
                placeholder="e.g. 15"
                className="w-48 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <p className="text-xs text-slate-500 mt-1">
                For home office, enter the % of your home used exclusively for business.
              </p>
            </div>
          )}

          {/* MEALS auto-note */}
          {category === "MEALS" && (
            <div className="sm:col-span-2">
              <p className="text-xs text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 rounded px-3 py-2">
                🍽 Meals are automatically set to 50% deductible per IRS rules.
              </p>
            </div>
          )}

          {/* Submit + error */}
          <div className="sm:col-span-2">
            {formError && (
              <p className="text-sm text-red-400 mb-2">❌ {formError}</p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
            >
              {submitting ? "Adding…" : "Add Expense"}
            </button>
          </div>
        </form>
      </div>

      {/* ─── Chart + Table ───────────────────────────────────────────────── */}
      {loading ? (
        <p className="text-slate-400 text-sm animate-pulse">Loading…</p>
      ) : fetchError ? (
        <p className="text-red-400 text-sm">❌ {fetchError}</p>
      ) : data && data.items.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Donut chart */}
          <div className="lg:col-span-1 rounded-xl bg-[#1e293b] border border-slate-700 p-6">
            <h3 className="text-base font-semibold text-white mb-4">By Category</h3>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {chartData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => [fmt(Number(v)), "Amount"]}
                  contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                />
                <Legend
                  wrapperStyle={{ fontSize: 11, color: "#94a3b8" }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Expense table */}
          <div className="lg:col-span-2 rounded-xl bg-[#1e293b] border border-slate-700 p-6">
            <h3 className="text-base font-semibold text-white mb-4">Expense History</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left py-2 pr-3 text-slate-400 font-medium">Date</th>
                    <th className="text-left py-2 pr-3 text-slate-400 font-medium">Category</th>
                    <th className="text-left py-2 pr-3 text-slate-400 font-medium">Description</th>
                    <th className="text-right py-2 pr-3 text-slate-400 font-medium">Amount</th>
                    <th className="text-right py-2 text-slate-400 font-medium">Deductible</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3 text-slate-400 whitespace-nowrap">
                        {new Date(item.date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="text-xs bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded">
                          {categoryLabel(item.category)}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300 truncate max-w-[180px]">
                        {item.description}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-red-400 font-medium">
                        {fmt(Number(item.amount))}
                      </td>
                      <td className="py-2.5 text-right text-slate-400">
                        {fmt(deductibleAmount(Number(item.amount), Number(item.deductiblePct)))}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-600">
                    <td colSpan={3} className="py-3 pr-3 text-slate-400 font-medium">
                      Total ({data.count} entries)
                    </td>
                    <td className="py-3 pr-3 text-right text-red-400 font-bold">
                      {fmt(data.totalAmount)}
                    </td>
                    <td className="py-3 text-right text-white font-bold">
                      {fmt(data.totalDeductible)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
          <p className="text-slate-500 text-sm">No expenses yet. Add one above or seed demo data.</p>
        </div>
      )}
    </div>
  );
}
