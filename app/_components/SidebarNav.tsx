"use client";

/**
 * GigFinance Sidebar Navigation Header
 * Client component — calls /api/seed on button click
 */

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_LINKS = [
  { href: "/", label: "Dashboard", icon: "📊" },
  { href: "/income", label: "Income", icon: "💰" },
  { href: "/expenses", label: "Expenses", icon: "🧾" },
  { href: "/tax", label: "Tax", icon: "📋" },
];

export default function SidebarNav() {
  const pathname = usePathname();
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState<string | null>(null);

  async function handleSeed() {
    setSeeding(true);
    setSeedMsg(null);
    try {
      const res = await fetch("/api/seed", { method: "POST", headers: { "ngrok-skip-browser-warning": "true" } });
      const data = await res.json();
      if (res.ok) {
        setSeedMsg(`✅ Seeded: ${data.counts.income} income, ${data.counts.expenses} expenses`);
      } else {
        setSeedMsg(`❌ ${data.error}`);
      }
    } catch {
      setSeedMsg("❌ Network error");
    } finally {
      setSeeding(false);
      // Clear message after 4s
      setTimeout(() => setSeedMsg(null), 4000);
    }
  }

  return (
    <>
      {/* Sidebar */}
      <aside className="fixed top-0 left-0 h-full w-56 bg-[#0f172a] border-r border-slate-800 flex flex-col z-20">
        {/* Logo */}
        <div className="px-6 py-5 border-b border-slate-800">
          <h1 className="text-xl font-bold text-white tracking-tight">
            <span className="text-emerald-400">Gig</span>Finance
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">Freelance Finance OS</p>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_LINKS.map(({ href, label, icon }) => {
            const isActive = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "text-slate-400 hover:text-white hover:bg-slate-800"
                }`}
              >
                <span>{icon}</span>
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Seed button at bottom of sidebar */}
        <div className="px-3 pb-6 space-y-2">
          <button
            onClick={handleSeed}
            disabled={seeding}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white transition-colors"
          >
            {seeding ? (
              <>
                <span className="animate-spin">⏳</span> Seeding…
              </>
            ) : (
              <>🌱 Seed Demo Data</>
            )}
          </button>
          {seedMsg && (
            <p className="text-xs text-slate-400 text-center leading-snug">{seedMsg}</p>
          )}
        </div>
      </aside>
    </>
  );
}
