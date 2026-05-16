/**
 * Prisma Seed Script — Creates demo user and realistic freelance data.
 *
 * Usage: npx prisma db seed
 * (Requires "prisma": { "seed": "tsx prisma/seed.ts" } in package.json)
 */

import { PrismaClient, ExpenseCategory } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma } from "@prisma/client";
import * as dotenv from "dotenv";

dotenv.config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter } as any);

const DEMO_USER_ID = "demo-user-001";

async function main() {
  console.log("🌱 Seeding GigFinance demo data…");

  // Ensure demo user exists
  await prisma.user.upsert({
    where: { id: DEMO_USER_ID },
    update: {},
    create: {
      id: DEMO_USER_ID,
      name: "Alex Demo",
      email: "alex@gigfinance.demo",
      state: "CA",
      filingStatus: "SINGLE",
    },
  });

  // Clear existing data
  await prisma.taxPayment.deleteMany({ where: { userId: DEMO_USER_ID } });
  await prisma.expense.deleteMany({ where: { userId: DEMO_USER_ID } });
  await prisma.income.deleteMany({ where: { userId: DEMO_USER_ID } });

  // ─── Income ────────────────────────────────────────────────────────────────
  const incomeData = [
    { amount: 3500, source: "Upwork", description: "React dashboard project", date: new Date("2026-01-08") },
    { amount: 2200, source: "Direct Client — TechCorp", description: "API integration", date: new Date("2026-01-20") },
    { amount: 5000, source: "Upwork", description: "Full-stack web app", date: new Date("2026-02-05") },
    { amount: 1800, source: "Direct Client — StartupXYZ", description: "Landing page", date: new Date("2026-02-18") },
    { amount: 6500, source: "Direct Client — Acme Corp", description: "Backend services", date: new Date("2026-03-03") },
    { amount: 2000, source: "Upwork", description: "Bug fixes and maintenance", date: new Date("2026-03-22") },
    { amount: 4200, source: "Direct Client — GlobalMedia", description: "CMS implementation", date: new Date("2026-04-07") },
    { amount: 3800, source: "Upwork", description: "Mobile app consulting", date: new Date("2026-04-25") },
    { amount: 7500, source: "Direct Client — FinTech Inc", description: "Dashboard & analytics", date: new Date("2026-05-10") },
    { amount: 1500, source: "Upwork", description: "Code review services", date: new Date("2026-05-28") },
  ];

  for (const d of incomeData) {
    await prisma.income.create({
      data: {
        userId: DEMO_USER_ID,
        amount: new Prisma.Decimal(d.amount),
        source: d.source,
        description: d.description,
        date: d.date,
      },
    });
  }

  // ─── Expenses ──────────────────────────────────────────────────────────────
  const expenseData: Array<{
    amount: number;
    category: ExpenseCategory;
    description: string;
    date: Date;
    deductiblePct?: number;
  }> = [
    { amount: 120, category: "OFFICE_EXPENSE", description: "Desk supplies", date: new Date("2026-01-05") },
    { amount: 299, category: "ADVERTISING", description: "Google Ads — portfolio", date: new Date("2026-01-12") },
    { amount: 85, category: "MEALS", description: "Client lunch — TechCorp", date: new Date("2026-01-15"), deductiblePct: 50 },
    { amount: 49, category: "UTILITIES", description: "Internet bill", date: new Date("2026-01-31") },
    { amount: 500, category: "HOME_OFFICE", description: "Home office deduction (Feb)", date: new Date("2026-02-01"), deductiblePct: 15 },
    { amount: 199, category: "SUPPLIES", description: "Dev tools subscription", date: new Date("2026-02-10") },
    { amount: 350, category: "LEGAL_PROFESSIONAL", description: "Contract review", date: new Date("2026-02-22") },
    { amount: 145, category: "TRAVEL", description: "Uber to client HQ", date: new Date("2026-03-08") },
    { amount: 78, category: "MEALS", description: "Team dinner", date: new Date("2026-03-14"), deductiblePct: 50 },
    { amount: 229, category: "ADVERTISING", description: "LinkedIn ads", date: new Date("2026-03-25") },
    { amount: 500, category: "HOME_OFFICE", description: "Home office deduction (Apr)", date: new Date("2026-04-01"), deductiblePct: 15 },
    { amount: 299, category: "SUPPLIES", description: "SaaS tools renewal", date: new Date("2026-04-12") },
    { amount: 650, category: "INSURANCE", description: "Business liability insurance", date: new Date("2026-04-20") },
    { amount: 95, category: "OFFICE_EXPENSE", description: "Printer cartridges", date: new Date("2026-04-28") },
    { amount: 199, category: "ADVERTISING", description: "Facebook ads", date: new Date("2026-05-05") },
    { amount: 500, category: "HOME_OFFICE", description: "Home office deduction (May)", date: new Date("2026-05-01"), deductiblePct: 15 },
    { amount: 112, category: "MEALS", description: "Networking event lunch", date: new Date("2026-05-15"), deductiblePct: 50 },
    { amount: 75, category: "UTILITIES", description: "Phone bill (business)", date: new Date("2026-05-31") },
  ];

  for (const d of expenseData) {
    await prisma.expense.create({
      data: {
        userId: DEMO_USER_ID,
        amount: new Prisma.Decimal(d.amount),
        category: d.category,
        description: d.description,
        date: d.date,
        deductiblePct: new Prisma.Decimal(d.deductiblePct ?? 100),
      },
    });
  }

  console.log(
    `✅ Seeded: ${incomeData.length} income entries, ${expenseData.length} expense entries`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
