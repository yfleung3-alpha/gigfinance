/**
 * POST /api/tax/payment — Log a quarterly estimated tax payment
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { DEMO_USER_ID } from "@/lib/constants";
import { z } from "zod";
import { Prisma } from "@prisma/client";

const TaxPaymentSchema = z.object({
  quarter: z.number().int().min(1).max(4),
  year: z.number().int().min(2020).max(2100),
  amount: z.number().positive("Amount must be positive"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = TaxPaymentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { quarter, year, amount } = parsed.data;

    // Ensure user exists
    const user = await prisma.user.findUnique({ where: { id: DEMO_USER_ID } });
    if (!user) {
      return NextResponse.json({ error: "User not found. Please seed demo data first." }, { status: 404 });
    }

    const payment = await prisma.taxPayment.upsert({
      where: {
        userId_quarter_year: {
          userId: DEMO_USER_ID,
          quarter,
          year,
        },
      },
      update: {
        amount: new Prisma.Decimal(amount),
        paidAt: new Date(),
      },
      create: {
        userId: DEMO_USER_ID,
        quarter,
        year,
        amount: new Prisma.Decimal(amount),
        paidAt: new Date(),
      },
    });

    return NextResponse.json(payment, { status: 201 });
  } catch (error) {
    console.error("[POST /api/tax/payment]", error);
    return NextResponse.json({ error: "Failed to log tax payment" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const year = new Date().getFullYear();
    const payments = await prisma.taxPayment.findMany({
      where: { userId: DEMO_USER_ID, year },
      orderBy: { quarter: "asc" },
    });
    return NextResponse.json(payments);
  } catch (error) {
    console.error("[GET /api/tax/payment]", error);
    return NextResponse.json({ error: "Failed to fetch payments" }, { status: 500 });
  }
}
