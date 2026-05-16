/**
 * POST /api/seed — Seed demo data for the prototype
 *
 * Creates the demo user if not present, clears existing data,
 * then inserts realistic freelance income and expense entries.
 */

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { DEMO_USER_ID } from "@/lib/constants";
import { ExpenseCategory } from "@prisma/client";
import { Prisma } from "@prisma/client";

export async function POST() {
  try {
    // Ensure demo user exists
    let user = await prisma.user.findUnique({ where: { id: DEMO_USER_ID } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          id: DEMO_USER_ID,
          name: "Alex Demo",
          email: "alex@gigfinance.demo",
          state: "CA",
          filingStatus: "SINGLE",
        },
      });
    }

    // Clear existing data for demo user
    await prisma.taxPayment.deleteMany({ where: { userId: DEMO_USER_ID } });
    await prisma.expense.deleteMany({ where: { userId: DEMO_USER_ID } });
    await prisma.income.deleteMany({ where: { userId: DEMO_USER_ID } });

    // ─── Seed Income (Jan–May 2025) ───────────────────────────────────────────
    const incomeData = [
      // January
      { amount: 3500, source: "Upwork", description: "React dashboard project", date: new Date("2025-01-08") },
      { amount: 2200, source: "Direct Client — TechCorp", description: "API integration", date: new Date("2025-01-20") },
      // February
      { amount: 5000, source: "Upwork", description: "Full-stack web app", date: new Date("2025-02-05") },
      { amount: 1800, source: "Direct Client — StartupXYZ", description: "Landing page", date: new Date("2025-02-18") },
      // March
      { amount: 6500, source: "Direct Client — Acme Corp", description: "Backend services", date: new Date("2025-03-03") },
      { amount: 2000, source: "Upwork", description: "Bug fixes and maintenance", date: new Date("2025-03-22") },
      // April
      { amount: 4200, source: "Direct Client — GlobalMedia", description: "CMS implementation", date: new Date("2025-04-07") },
      { amount: 3800, source: "Upwork", description: "Mobile app consulting", date: new Date("2025-04-25") },
      // May
      { amount: 7500, source: "Direct Client — FinTech Inc", description: "Dashboard & analytics", date: new Date("2025-05-10") },
      { amount: 1500, source: "Upwork", description: "Code review services", date: new Date("2025-05-28") },
    ];

    const incomeRecords = await Promise.all(
      incomeData.map((d) =>
        prisma.income.create({
          data: {
            userId: DEMO_USER_ID,
            amount: new Prisma.Decimal(d.amount),
            source: d.source,
            description: d.description,
            date: d.date,
          },
        })
      )
    );

    // ─── Seed Expenses (Jan–May 2025) ─────────────────────────────────────────
    const expenseData: Array<{
      amount: number;
      category: ExpenseCategory;
      description: string;
      date: Date;
      deductiblePct?: number;
    }> = [
      // January
      { amount: 120, category: "OFFICE_EXPENSE", description: "Desk supplies", date: new Date("2025-01-05") },
      { amount: 299, category: "ADVERTISING", description: "Google Ads — portfolio", date: new Date("2025-01-12") },
      { amount: 85, category: "MEALS", description: "Client lunch — TechCorp", date: new Date("2025-01-15") },
      { amount: 49, category: "UTILITIES", description: "Internet bill", date: new Date("2025-01-31") },
      // February
      { amount: 500, category: "HOME_OFFICE", description: "Home office deduction (Feb)", date: new Date("2025-02-01"), deductiblePct: 15 },
      { amount: 199, category: "SUPPLIES", description: "Dev tools subscription", date: new Date("2025-02-10") },
      { amount: 350, category: "LEGAL_PROFESSIONAL", description: "Contract review", date: new Date("2025-02-22") },
      // March
      { amount: 145, category: "TRAVEL", description: "Uber to client HQ", date: new Date("2025-03-08") },
      { amount: 78, category: "MEALS", description: "Team dinner", date: new Date("2025-03-14") },
      { amount: 229, category: "ADVERTISING", description: "LinkedIn ads", date: new Date("2025-03-25") },
      // April
      { amount: 500, category: "HOME_OFFICE", description: "Home office deduction (Apr)", date: new Date("2025-04-01"), deductiblePct: 15 },
      { amount: 299, category: "SUPPLIES", description: "SaaS tools renewal", date: new Date("2025-04-12") },
      { amount: 650, category: "INSURANCE", description: "Business liability insurance", date: new Date("2025-04-20") },
      { amount: 95, category: "OFFICE_EXPENSE", description: "Printer cartridges", date: new Date("2025-04-28") },
      // May
      { amount: 199, category: "ADVERTISING", description: "Facebook ads", date: new Date("2025-05-05") },
      { amount: 500, category: "HOME_OFFICE", description: "Home office deduction (May)", date: new Date("2025-05-01"), deductiblePct: 15 },
      { amount: 112, category: "MEALS", description: "Networking event lunch", date: new Date("2025-05-15") },
      { amount: 75, category: "UTILITIES", description: "Phone bill (business)", date: new Date("2025-05-31") },
    ];

    const expenseRecords = await Promise.all(
      expenseData.map((d) =>
        prisma.expense.create({
          data: {
            userId: DEMO_USER_ID,
            amount: new Prisma.Decimal(d.amount),
            category: d.category,
            description: d.description,
            date: d.date,
            deductiblePct:
              d.deductiblePct !== undefined
                ? new Prisma.Decimal(d.deductiblePct)
                : d.category === "MEALS"
                ? new Prisma.Decimal(50)
                : new Prisma.Decimal(100),
          },
        })
      )
    );

    return NextResponse.json({
      message: "Seeded successfully",
      counts: {
        income: incomeRecords.length,
        expenses: expenseRecords.length,
      },
    });
  } catch (error) {
    console.error("[POST /api/seed]", error);
    return NextResponse.json({ error: "Failed to seed data" }, { status: 500 });
  }
}
