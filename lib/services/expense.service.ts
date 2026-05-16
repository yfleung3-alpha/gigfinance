/**
 * Expense Service — Business logic for expense CRUD operations.
 */

import { prisma } from "../db/prisma";
import { Expense, Prisma, ExpenseCategory } from "@prisma/client";
import { calculateDeductibleExpenseAmount } from "../tax/calculator";

export interface CreateExpenseInput {
  userId: string;
  amount: number;
  category: ExpenseCategory;
  description: string;
  date: Date;
  isBusinessExpense?: boolean;
  deductiblePct?: number;
}

export interface ExpenseWithTotal {
  items: Expense[];
  totalAmount: number;
  totalDeductible: number;
  count: number;
}

export interface ExpenseCategoryBreakdown {
  category: ExpenseCategory;
  total: number;
  deductible: number;
  count: number;
}

/**
 * Create a new expense entry for a user.
 * Automatically sets the deductiblePct for MEALS to 50 if not overridden.
 */
export async function createExpense(input: CreateExpenseInput): Promise<Expense> {
  // Default MEALS to 50% deductible per IRS rules
  const deductiblePct =
    input.deductiblePct !== undefined
      ? input.deductiblePct
      : input.category === "MEALS"
      ? 50
      : 100;

  return prisma.expense.create({
    data: {
      userId: input.userId,
      amount: new Prisma.Decimal(input.amount),
      category: input.category,
      description: input.description,
      date: input.date,
      isBusinessExpense: input.isBusinessExpense ?? true,
      deductiblePct: new Prisma.Decimal(deductiblePct),
    },
  });
}

/**
 * Get all expenses for a user, optionally filtered by date range or category.
 * Returns items sorted by date descending.
 */
export async function getExpensesByUser(
  userId: string,
  options?: {
    startDate?: Date;
    endDate?: Date;
    category?: ExpenseCategory;
  }
): Promise<ExpenseWithTotal> {
  const where: Prisma.ExpenseWhereInput = { userId };

  if (options?.startDate || options?.endDate) {
    where.date = {};
    if (options.startDate) where.date.gte = options.startDate;
    if (options.endDate) where.date.lte = options.endDate;
  }

  if (options?.category) {
    where.category = options.category;
  }

  const items = await prisma.expense.findMany({
    where,
    orderBy: { date: "desc" },
  });

  let totalAmount = 0;
  let totalDeductible = 0;

  for (const item of items) {
    const amount = Number(item.amount);
    const pct = Number(item.deductiblePct);
    totalAmount += amount;
    totalDeductible += calculateDeductibleExpenseAmount(amount, item.category, pct);
  }

  return {
    items,
    totalAmount: Math.round(totalAmount * 100) / 100,
    totalDeductible: Math.round(totalDeductible * 100) / 100,
    count: items.length,
  };
}

/**
 * Get expense totals broken down by IRS category for a given year.
 * Useful for the Schedule C summary view.
 */
export async function getExpenseCategoryBreakdown(
  userId: string,
  year: number = new Date().getFullYear()
): Promise<ExpenseCategoryBreakdown[]> {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31, 23, 59, 59);

  const expenses = await prisma.expense.findMany({
    where: { userId, date: { gte: startDate, lte: endDate } },
    select: { amount: true, category: true, deductiblePct: true },
  });

  const byCategory = new Map<
    ExpenseCategory,
    { total: number; deductible: number; count: number }
  >();

  for (const expense of expenses) {
    const amount = Number(expense.amount);
    const pct = Number(expense.deductiblePct);
    const deductible = calculateDeductibleExpenseAmount(amount, expense.category, pct);
    const existing = byCategory.get(expense.category);

    if (existing) {
      existing.total += amount;
      existing.deductible += deductible;
      existing.count += 1;
    } else {
      byCategory.set(expense.category, {
        total: amount,
        deductible: deductible,
        count: 1,
      });
    }
  }

  return Array.from(byCategory.entries()).map(([category, data]) => ({
    category,
    total: Math.round(data.total * 100) / 100,
    deductible: Math.round(data.deductible * 100) / 100,
    count: data.count,
  }));
}

/**
 * Get year-to-date total deductible expenses.
 */
export async function getYearToDateDeductibleExpenses(
  userId: string,
  year: number = new Date().getFullYear()
): Promise<number> {
  const startDate = new Date(year, 0, 1);
  const endDate = new Date(year, 11, 31, 23, 59, 59);

  const expenses = await prisma.expense.findMany({
    where: { userId, date: { gte: startDate, lte: endDate } },
    select: { amount: true, category: true, deductiblePct: true },
  });

  let total = 0;
  for (const e of expenses) {
    total += calculateDeductibleExpenseAmount(
      Number(e.amount),
      e.category,
      Number(e.deductiblePct)
    );
  }
  return Math.round(total * 100) / 100;
}

/**
 * Delete an expense (must belong to the user).
 */
export async function deleteExpense(id: string, userId: string): Promise<void> {
  await prisma.expense.deleteMany({
    where: { id, userId },
  });
}
