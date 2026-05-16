/**
 * Dashboard Service — Aggregates data for the main dashboard view.
 *
 * Returns everything the dashboard needs in a single call:
 * - YTD income and expenses
 * - Tax jar amount (how much should be set aside right now)
 * - Safe-to-spend amount
 * - Quarterly tax payment deadlines
 * - Net income and estimated annual tax
 * - Recent transactions (income + expenses interleaved)
 */

import { prisma } from "../db/prisma";
import {
  calculateEstimatedAnnualTax,
  calculateTaxJar,
  calculateSafeToSpend,
  getQuarterDeadlines,
  type FilingStatus,
  type QuarterDeadline,
} from "../tax/calculator";
import { getYearToDateIncome, getMonthlyIncomeTotals } from "./income.service";
import { getYearToDateDeductibleExpenses, getExpenseCategoryBreakdown } from "./expense.service";
import { Income, Expense } from "@prisma/client";

export interface RecentTransaction {
  id: string;
  type: "income" | "expense";
  amount: number;
  label: string;
  category?: string;
  date: Date;
}

export interface DashboardData {
  // Income
  ytdIncome: number;
  monthlyIncome: { month: number; monthLabel: string; total: number }[];

  // Expenses
  ytdExpenses: number;
  ytdDeductibleExpenses: number;
  expenseCategoryBreakdown: Awaited<ReturnType<typeof getExpenseCategoryBreakdown>>;

  // Net
  netIncome: number;

  // Tax
  estimatedAnnualTax: number;
  quarterlyPayment: number;
  taxJar: number;
  taxJarProgress: number; // 0–100 percentage of goal funded
  totalTaxPaymentsMade: number;
  quarterDeadlines: QuarterDeadline[];

  // Safe to spend
  safeToSpend: number;

  // Recent activity (last 10 transactions)
  recentTransactions: RecentTransaction[];
}

/**
 * Get all dashboard data for a user.
 *
 * @param userId - User ID
 * @param year - Tax year (defaults to current year)
 */
export async function getDashboardData(
  userId: string,
  year: number = new Date().getFullYear()
): Promise<DashboardData> {
  // Fetch user for filing status
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const filingStatus = user.filingStatus as FilingStatus;

  // Fetch all data in parallel
  const [
    ytdIncome,
    ytdDeductibleExpenses,
    monthlyIncome,
    expenseCategoryBreakdown,
    taxPayments,
    recentIncomes,
    recentExpenses,
  ] = await Promise.all([
    getYearToDateIncome(userId, year),
    getYearToDateDeductibleExpenses(userId, year),
    getMonthlyIncomeTotals(userId, year),
    getExpenseCategoryBreakdown(userId, year),
    prisma.taxPayment.findMany({
      where: { userId, year },
      orderBy: { quarter: "asc" },
    }),
    prisma.income.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 10,
    }),
    prisma.expense.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 10,
    }),
  ]);

  // Net income = YTD income - deductible expenses
  const netIncome = Math.max(0, ytdIncome - ytdDeductibleExpenses);

  // Tax calculations
  const estimatedAnnualTax = calculateEstimatedAnnualTax(netIncome, filingStatus);
  const quarterlyPayment = Math.round((estimatedAnnualTax / 4) * 100) / 100;
  const totalTaxPaymentsMade = taxPayments.reduce(
    (sum, p) => sum + Number(p.amount),
    0
  );

  // Months elapsed in the year (1–12)
  const now = new Date();
  const monthsElapsed =
    year < now.getFullYear()
      ? 12
      : year > now.getFullYear()
      ? 0
      : now.getMonth() + 1; // getMonth() is 0-indexed

  const taxJar = calculateTaxJar(estimatedAnnualTax, monthsElapsed, totalTaxPaymentsMade);
  const taxJarGoal = (estimatedAnnualTax * monthsElapsed) / 12;
  const taxJarProgress =
    taxJarGoal > 0
      ? Math.min(100, Math.round((totalTaxPaymentsMade / taxJarGoal) * 100))
      : 100;

  // Safe to spend (using YTD income, tax jar, total expenses)
  const safeToSpend = calculateSafeToSpend(ytdIncome, taxJar, ytdDeductibleExpenses);

  // Quarter deadlines
  const quarterDeadlines = getQuarterDeadlines(year);

  // Interleave and sort recent transactions
  const recentTransactions: RecentTransaction[] = [
    ...recentIncomes.map((i: Income): RecentTransaction => ({
      id: i.id,
      type: "income",
      amount: Number(i.amount),
      label: i.source,
      date: i.date,
    })),
    ...recentExpenses.map((e: Expense): RecentTransaction => ({
      id: e.id,
      type: "expense",
      amount: Number(e.amount),
      label: e.description,
      category: e.category,
      date: e.date,
    })),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 10);

  return {
    ytdIncome,
    monthlyIncome,
    ytdExpenses: ytdDeductibleExpenses,
    ytdDeductibleExpenses,
    expenseCategoryBreakdown,
    netIncome,
    estimatedAnnualTax,
    quarterlyPayment,
    taxJar,
    taxJarProgress,
    totalTaxPaymentsMade,
    quarterDeadlines,
    safeToSpend,
    recentTransactions,
  };
}

/**
 * Get a summary of AI coaching insights for the current financial state.
 * Returns plain text insights — can be replaced with real LLM call when
 * OPENAI_API_KEY is set.
 */
export function getAIInsights(data: DashboardData): string[] {
  const insights: string[] = [];

  // Tax underpayment warning
  if (data.taxJar > 1000) {
    insights.push(
      `💡 You should have $${data.taxJar.toLocaleString()} set aside for taxes right now. ` +
        `Your next quarterly payment of ~$${data.quarterlyPayment.toLocaleString()} is coming up.`
    );
  }

  // Good month insight
  if (data.ytdIncome > 0 && data.netIncome > data.ytdIncome * 0.7) {
    insights.push(
      `✅ Your expenses are well-controlled — you're keeping ${Math.round(
        (data.netIncome / data.ytdIncome) * 100
      )}% of your gross income.`
    );
  }

  // Low savings warning
  if (data.safeToSpend < data.ytdIncome * 0.1 && data.ytdIncome > 0) {
    insights.push(
      `⚠️ After taxes and expenses, only $${data.safeToSpend.toLocaleString()} is safe to spend. Consider reviewing your expenses.`
    );
  }

  // Default insight
  if (insights.length === 0) {
    insights.push(
      `📊 Add income and expense entries to get personalised financial insights.`
    );
  }

  return insights.slice(0, 3);
}
