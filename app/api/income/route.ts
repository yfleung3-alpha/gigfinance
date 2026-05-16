/**
 * POST /api/income — Create income entry
 * GET  /api/income — List income for the demo user
 */

import { NextRequest, NextResponse } from "next/server";
import { createIncome, getIncomeByUser } from "@/lib/services/income.service";
import { DEMO_USER_ID } from "@/lib/constants";
import { z } from "zod";

const CreateIncomeSchema = z.object({
  amount: z.number().positive("Amount must be positive"),
  source: z.string().min(1, "Source is required"),
  description: z.string().optional(),
  date: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const result = await getIncomeByUser(DEMO_USER_ID, {
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("[GET /api/income]", error);
    return NextResponse.json({ error: "Failed to fetch income" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = CreateIncomeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const income = await createIncome({
      userId: DEMO_USER_ID,
      amount: parsed.data.amount,
      source: parsed.data.source,
      description: parsed.data.description,
      date: new Date(parsed.data.date),
    });

    return NextResponse.json(income, { status: 201 });
  } catch (error) {
    console.error("[POST /api/income]", error);
    return NextResponse.json({ error: "Failed to create income" }, { status: 500 });
  }
}
