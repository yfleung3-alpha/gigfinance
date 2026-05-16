"use client";

/**
 * Tax Page — Full tax breakdown, jar visualization, quarterly payments
 */

import { useEffect, useState } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface TaxEstimate {
  annualTax: number;
  quarterlyPayment: number;
  seTax: number;
  federalTax: number;
  qbiDeduction: number;
  netIncome: number;
  ytdIncome: number;
  ytdDeductibleExpenses: number;
}

interface TaxPayment {
  id: string;
  quarter: number;
  year: number;
  amount: string | number;
  paidAt: string;
}

interface QuarterDeadline {
  quarter: number;
  periodLabel: string;
  deadline: string;
  daysRemaining: number;
  isPast: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(n);
}

// Quarter deadlines (2025)
const QUARTER_DEADLINES: QuarterDeadline[] = [
  { quarter: 1, periodLabel: "Jan – Mar", deadline: "2025-04-15", daysRemaining: 0, isPast: false },
  { quarter: 2, periodLabel: "Apr – May", deadline: "2025-06-17", daysRemaining: 0, isPast: false },
  { quarter: 3, periodLabel: "Jun – Aug", deadline: "2025-09-16", daysRemaining: 0, isPast: false },
  { quarter: 4, periodLabel: "Sep – Dec", deadline: "2026-01-15", daysRemaining: 0, isPast: false },
].map((q) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(q.deadline);
  const ms = d.getTime() - today.getTime();
  const days = Math.ceil(ms / (1000 * 60 * 60 * 24));
  return { ...q, daysRemaining: days, isPast: days < 0 };
});

// ─── Component ───────────────────────────────────────────────────────────────

export default function TaxPage() {
  const [estimate, setEstimate] = useState<TaxEstimate | null>(null);
  const [payments, setPayments] = useState<TaxPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Payment modal state
  const [showModal, setShowModal] = useState(false);
  const [modalQuarter, setModalQuarter] = useState(1);
  const [modalYear] = useState(new Date().getFullYear());
  const [modalAmount, setModalAmount] = useState("");
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const [estRes, payRes] = await Promise.all([
        fetch("/api/tax/estimate", { headers: { "ngrok-skip-browser-warning": "true" } }),
        fetch("/api/tax/payment", { headers: { "ngrok-skip-browser-warning": "true" } }),
      ]);
      const [est, pay] = await Promise.all([estRes.json(), payRes.json()]);
      if (!estRes.ok) throw new Error(est.error ?? "Failed to load estimate");
      setEstimate(est);
      setPayments(Array.isArray(pay) ? pay : []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handlePayment(e: React.FormEvent) {
    e.preventDefault();
    setModalError(null);
    setModalSubmitting(true);
    try {
      const res = await fetch("/api/tax/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
        body: JSON.stringify({
          quarter: modalQuarter,
          year: modalYear,
          amount: parseFloat(modalAmount),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Failed to log payment");
      setShowModal(false);
      setModalAmount("");
      await load();
    } catch (e: unknown) {
      setModalError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setModalSubmitting(false);
    }
  }

  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-slate-400 animate-pulse">Loading tax data…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-red-900/20 border border-red-800 p-6 text-red-400">
        <p className="font-semibold">Error loading tax data</p>
        <p className="text-sm mt-1">{error}</p>
        <p className="text-sm mt-2 text-slate-400">Seed demo data first, then refresh.</p>
      </div>
    );
  }

  if (!estimate) return null;

  const jarPct =
    estimate.annualTax > 0
      ? Math.min(100, Math.round((totalPaid / estimate.annualTax) * 100))
      : 100;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-white">Tax Center</h2>
        <button
          onClick={() => setShowModal(true)}
          className="bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          + Log Payment
        </button>
      </div>

      {/* ─── Tax Breakdown ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
          <h3 className="text-base font-semibold text-white mb-4">Tax Breakdown</h3>
          <div className="space-y-3">
            {[
              { label: "Gross Income (YTD)", value: fmt(estimate.ytdIncome), muted: false },
              { label: "Deductible Expenses", value: `−${fmt(estimate.ytdDeductibleExpenses)}`, muted: true },
              { label: "Net Income", value: fmt(estimate.netIncome), muted: false },
              { label: "QBI Deduction (20%)", value: `−${fmt(estimate.qbiDeduction)}`, muted: true },
              { label: "Self-Employment Tax (15.3%)", value: fmt(estimate.seTax), muted: false },
              { label: "Federal Income Tax", value: fmt(estimate.federalTax), muted: false },
              { label: "Total Estimated Annual Tax", value: fmt(estimate.annualTax), highlight: true },
              { label: "Quarterly Payment (~Q)", value: fmt(estimate.quarterlyPayment), highlight: true },
            ].map(({ label, value, muted, highlight }) => (
              <div
                key={label}
                className={`flex justify-between items-center ${
                  highlight ? "border-t border-slate-600 pt-2 mt-2" : ""
                }`}
              >
                <span className={`text-sm ${muted ? "text-slate-500" : "text-slate-300"}`}>
                  {label}
                </span>
                <span
                  className={`text-sm font-semibold ${
                    highlight ? "text-yellow-400 text-base" : "text-white"
                  }`}
                >
                  {value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Tax Jar Visual */}
        <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
          <h3 className="text-base font-semibold text-white mb-4">Tax Jar 🫙</h3>
          <div className="flex flex-col items-center gap-4">
            {/* Circular progress */}
            <div className="relative w-40 h-40">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 144 144">
                <circle cx="72" cy="72" r="60" fill="none" stroke="#334155" strokeWidth="12" />
                <circle
                  cx="72"
                  cy="72"
                  r="60"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="12"
                  strokeDasharray={`${2 * Math.PI * 60}`}
                  strokeDashoffset={`${2 * Math.PI * 60 * (1 - jarPct / 100)}`}
                  strokeLinecap="round"
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-yellow-400">{jarPct}%</span>
                <span className="text-xs text-slate-400">funded</span>
              </div>
            </div>

            <div className="text-center">
              <p className="text-sm text-slate-400">Paid so far</p>
              <p className="text-2xl font-bold text-white">{fmt(totalPaid)}</p>
              <p className="text-xs text-slate-500 mt-0.5">of {fmt(estimate.annualTax)} annual estimate</p>
            </div>

            {/* Linear bar */}
            <div className="w-full">
              <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-yellow-400 rounded-full transition-all duration-700"
                  style={{ width: `${jarPct}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-slate-500 mt-1">
                <span>$0</span>
                <span>{fmt(estimate.annualTax)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Quarterly Deadlines ─────────────────────────────────────────── */}
      <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
        <h3 className="text-base font-semibold text-white mb-4">Quarterly Deadlines</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {QUARTER_DEADLINES.map((q) => {
            const paid = payments.find((p) => p.quarter === q.quarter);
            return (
              <div
                key={q.quarter}
                className={`rounded-lg border p-4 ${
                  paid
                    ? "border-emerald-700 bg-emerald-500/5"
                    : q.isPast
                    ? "border-red-800 bg-red-500/5"
                    : "border-slate-700 bg-slate-800/30"
                }`}
              >
                <p className="text-sm font-semibold text-white">Q{q.quarter}</p>
                <p className="text-xs text-slate-400">{q.periodLabel}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Due:{" "}
                  {new Date(q.deadline).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </p>
                {paid ? (
                  <span className="mt-2 inline-block text-xs bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded">
                    ✓ Paid {fmt(Number(paid.amount))}
                  </span>
                ) : q.isPast ? (
                  <span className="mt-2 inline-block text-xs bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded">
                    ⚠ Overdue
                  </span>
                ) : (
                  <span className="mt-2 inline-block text-xs bg-slate-600 text-slate-400 px-1.5 py-0.5 rounded">
                    {q.daysRemaining}d remaining
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── Payments Made ───────────────────────────────────────────────── */}
      <div className="rounded-xl bg-[#1e293b] border border-slate-700 p-6">
        <h3 className="text-base font-semibold text-white mb-4">Payments Made</h3>
        {payments.length === 0 ? (
          <p className="text-slate-500 text-sm">No payments logged yet. Use &ldquo;Log Payment&rdquo; above.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left py-2 pr-4 text-slate-400 font-medium">Quarter</th>
                <th className="text-left py-2 pr-4 text-slate-400 font-medium">Year</th>
                <th className="text-left py-2 pr-4 text-slate-400 font-medium">Paid On</th>
                <th className="text-right py-2 text-slate-400 font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-b border-slate-800/50">
                  <td className="py-2.5 pr-4 text-white">Q{p.quarter}</td>
                  <td className="py-2.5 pr-4 text-slate-400">{p.year}</td>
                  <td className="py-2.5 pr-4 text-slate-400">
                    {new Date(p.paidAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </td>
                  <td className="py-2.5 text-right text-emerald-400 font-medium">
                    {fmt(Number(p.amount))}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-600">
                <td colSpan={3} className="py-3 text-slate-400 font-medium">Total Paid</td>
                <td className="py-3 text-right text-white font-bold">{fmt(totalPaid)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {/* ─── Payment Modal ───────────────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl p-6 w-full max-w-sm mx-4">
            <h3 className="text-base font-semibold text-white mb-4">Log Tax Payment</h3>
            <form onSubmit={handlePayment} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Quarter</label>
                <select
                  value={modalQuarter}
                  onChange={(e) => setModalQuarter(Number(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                >
                  <option value={1}>Q1 (Jan–Mar)</option>
                  <option value={2}>Q2 (Apr–May)</option>
                  <option value={3}>Q3 (Jun–Aug)</option>
                  <option value={4}>Q4 (Sep–Dec)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Amount ($)</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={modalAmount}
                  onChange={(e) => setModalAmount(e.target.value)}
                  placeholder={estimate ? fmt(estimate.quarterlyPayment).replace("$", "") : "0.00"}
                  className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
              {modalError && <p className="text-sm text-red-400">❌ {modalError}</p>}
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setModalError(null); setModalAmount(""); }}
                  className="flex-1 border border-slate-600 text-slate-300 text-sm font-medium px-4 py-2 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
                >
                  {modalSubmitting ? "Saving…" : "Save Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
