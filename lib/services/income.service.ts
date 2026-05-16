/**
 * Income Service — Business logic for income CRUD operations.
 *
 * Separating service from route handler makes the business logic
 * independently testable without Next.js request/response objects.
 */

import { prisma } from "../db/prisma";
import { Income, Prisma } from "@prisma/client";

export interface CreateIncomeInput {
  userId: string;
  amount: number;
  source: string;
  description?: string;
  date: Date;
}

export interface IncomeWithTotal {
  items: Income[];
  totalAmount: number;
  count: number;
}

/**
 * Create a new income entry for a user.
 */
export async function createIncome(input: CreateIncomeInput): Promise<Income> {
  return prisma.income.create({
    data: {
      userId: input.userId,
      amount: new Prisma.Decimal(input.amount),
      source: input.source,
      description: input.description ?? null,
      date: input.date,
    },
  });
}

/**
 * Get all income entries for a user, optionally filtered by date range.
 * Returns items sorted by date descending (most recent first).
 */
export async function getIncomeByUser(
  userId: string,
  options?: { startDate?: Date; endDate?: Date }
): Promise<IncomeWithTotal> {
  const where: Prisma.IncomeWhereInput = { userId };

  if (options?.startDate || options?.endDate) {
    where.date = {};
    if (options.startDate) where.date.gte = options.startDate;
    if (options.endDate) where.date.lte = options.endDate;
  }

  const [items, aggregate] = await Promise.all([
    prisma.income.findMany({
      where,
      orderBy: { date: "desc" },
    }),
    prisma.income.aggregate({
      where,
      _sum: { amount: true },
      _count: true,
    }),
  ]);

  return {
    items,
    totalAmount: Number(aggregate._sum.amount ?? 0),
    count: aggregate._count,
  };
}

/**
 * Get income total for the current calendar year.
 */
export async function getYearToDateIncome(
  userId: string,
  year: number = new Date().getFullYear()
): Promise<number> {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31, 23, 59, 59);

  const aggregate = await prisma.income.aggregate({
    where: {
      userId,
      date: { gte: startDate, lte: endDate },
    },
    _sum: { amount: true },
  });

  return Number(aggregate._sum.amount ?? 0);
}

/**
 * Get monthly income totals for a given year (for charts).
 * Returns array of 12 items, one per month.
 */
export async function getMonthlyIncomeTotals(
  userId: string,
  year: number = new Date().getFullYear()
): Promise<{ month: number; monthLabel: string; total: number }[]> {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31, 23, 59, 59);

  const incomes = await prisma.income.findMany({
    where: { userId, date: { gte: startDate, lte: endDate } },
    select: { amount: true, date: true },
  });

  const MONTH_LABELS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];

  const monthlyTotals = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    monthLabel: MONTH_LABELS[i],
    total: 0,
  }));

  for (const income of incomes) {
    const month = income.date.getMonth(); // 0-indexed
    monthlyTotals[month].total += Number(income.amount);
  }

  return monthlyTotals;
}

/**
 * Delete an income entry (must belong to the user).
 */
export async function deleteIncome(id: string, userId: string): Promise<void> {
  await prisma.income.deleteMany({
    where: { id, userId },
  });
}
