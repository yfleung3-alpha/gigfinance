/**
 * Root Layout — dark sidebar shell for GigFinance
 */

import type { Metadata } from "next";
import "./globals.css";
import SidebarNav from "./_components/SidebarNav";

export const metadata: Metadata = {
  title: "GigFinance — Freelance Finance OS",
  description: "Track income, expenses, and estimated taxes for freelancers",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-[#0f172a] text-white antialiased">
        {/* Sidebar navigation (client component) */}
        <SidebarNav />

        {/* Main content area — offset by sidebar width */}
        <main className="ml-56 min-h-screen">
          {/* Top header bar */}
          <header className="sticky top-0 z-10 bg-[#0f172a]/80 backdrop-blur border-b border-slate-800 px-8 py-4">
            <p className="text-sm text-slate-400">
              GigFinance — Demo Mode &nbsp;
              <span className="text-slate-600">|</span>
              &nbsp; Click &ldquo;Seed Demo Data&rdquo; in the sidebar to populate sample data
            </p>
          </header>

          {/* Page content */}
          <div className="px-8 py-6">{children}</div>
        </main>
      </body>
    </html>
  );
}
