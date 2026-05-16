"use client";

/**
 * Income Page — Add new income entries and view history
 */

import { useEffect, useState } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Income {
  id: string;
  amount: string | number;
  source: string;
  description: string | null;
  date: string;
}

interface IncomeResponse {
  items: Income[];
  totalAmount: number;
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

// ─── Component ───────────────────────────────────────────────────────────────

export default function IncomePage() {
  const [data, setData] = useState<IncomeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Form state
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(today());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function loadIncome() {
    setFetchError(null);
    try {
      const res = await fetch("/api/income", { headers: { "ngrok-skip-browser-warning": "true" } });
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
    loadIncome();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/income", {
        method: "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
        body: JSON.stringify({
          amount: parseFloat(amount),
          source,
          description: description || undefined,
          date,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        throw new Error(d.error ?? "Failed to create income");
      }
      // Clear form on success
      setAmount("");
      setSource("");
      setDescription("");
      setDate(today());
      // Reload income list
      await loadIncome();
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-white">Income</h2>

      {/* ─── Add Income Form ─────────────────────────────────────────────── */}
      <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
        <h3 className="text-base font-semibold text-white mb-4">Add Income Entry</h3>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Amount */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Amount ($)</label>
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

          {/* Source */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Source *</label>
            <input
              type="text"
              required
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. Upwork, Direct Client"
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Description (optional)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Project details"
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
              {submitting ? "Adding…" : "Add Income"}
            </button>
          </div>
        </form>
      </div>

      {/* ─── Income History ──────────────────────────────────────────────── */}
      <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
        <h3 className="text-base font-semibold text-white mb-4">Income History</h3>

        {loading ? (
          <p className="text-slate-400 text-sm animate-pulse">Loading…</p>
        ) : fetchError ? (
          <p className="text-red-400 text-sm">❌ {fetchError}</p>
        ) : !data || data.items.length === 0 ? (
          <p className="text-slate-500 text-sm">No income entries yet. Add one above or seed demo data.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left py-2 pr-4 text-slate-400 font-medium">Date</th>
                    <th className="text-left py-2 pr-4 text-slate-400 font-medium">Source</th>
                    <th className="text-left py-2 pr-4 text-slate-400 font-medium">Description</th>
                    <th className="text-right py-2 text-slate-400 font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="py-2.5 pr-4 text-slate-400 whitespace-nowrap">
                        {new Date(item.date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-2.5 pr-4 text-white">{item.source}</td>
                      <td className="py-2.5 pr-4 text-slate-400">{item.description ?? "—"}</td>
                      <td className="py-2.5 text-right text-emerald-400 font-medium">
                        {fmt(Number(item.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-600">
                    <td colSpan={3} className="py-3 pr-4 text-slate-400 font-medium">
                      Total ({data.count} entries)
                    </td>
                    <td className="py-3 text-right text-white font-bold">
                      {fmt(data.totalAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
