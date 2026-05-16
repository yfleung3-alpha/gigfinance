/**
 * POST /api/expenses — Create expense entry
 * GET  /api/expenses — List expenses for the demo user
 */

import { NextRequest, NextResponse } from "next/server";
import { createExpense, getExpensesByUser } from "@/lib/services/expense.service";
import { DEMO_USER_ID } from "@/lib/constants";
import { z } from "zod";
import { ExpenseCategory } from "@prisma/client";

const CreateExpenseSchema = z.object({
  amount: z.number().positive("Amount must be positive"),
  category: z.nativeEnum(ExpenseCategory),
  description: z.string().min(1, "Description is required"),
  date: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  deductiblePct: z.number().min(0).max(100).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const result = await getExpensesByUser(DEMO_USER_ID, {
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("[GET /api/expenses]", error);
    return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = CreateExpenseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const expense = await createExpense({
      userId: DEMO_USER_ID,
      amount: parsed.data.amount,
      category: parsed.data.category,
      description: parsed.data.description,
      date: new Date(parsed.data.date),
      deductiblePct: parsed.data.deductiblePct,
    });

    return NextResponse.json(expense, { status: 201 });
  } catch (error) {
    console.error("[POST /api/expenses]", error);
    return NextResponse.json({ error: "Failed to create expense" }, { status: 500 });
  }
}
