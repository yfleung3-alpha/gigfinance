/**
 * GET /api/tax/estimate — Returns tax breakdown for the demo user
 */

import { NextResponse } from "next/server";
import { DEMO_USER_ID } from "@/lib/constants";
import { prisma } from "@/lib/db/prisma";
import {
  calculateSETax,
  calculateFederalIncomeTax,
  calculateQBIDeduction,
  calculateEstimatedAnnualTax,
  type FilingStatus,
} from "@/lib/tax/calculator";
import { getYearToDateIncome } from "@/lib/services/income.service";
import { getYearToDateDeductibleExpenses } from "@/lib/services/expense.service";

export async function GET() {
  try {
    const year = new Date().getFullYear();

    const user = await prisma.user.findUniqueOrThrow({ where: { id: DEMO_USER_ID } });
    const filingStatus = user.filingStatus as FilingStatus;

    const [ytdIncome, ytdDeductibleExpenses] = await Promise.all([
      getYearToDateIncome(DEMO_USER_ID, year),
      getYearToDateDeductibleExpenses(DEMO_USER_ID, year),
    ]);

    const netIncome = Math.max(0, ytdIncome - ytdDeductibleExpenses);
    const seTax = calculateSETax(netIncome);
    const qbiDeduction = calculateQBIDeduction(netIncome);
    const seTaxDeduction = seTax / 2;
    const adjustedGross = Math.max(0, netIncome - seTaxDeduction - qbiDeduction);
    const federalTax = calculateFederalIncomeTax(adjustedGross, filingStatus);
    const annualTax = calculateEstimatedAnnualTax(netIncome, filingStatus);
    const quarterlyPayment = Math.round((annualTax / 4) * 100) / 100;

    return NextResponse.json({
      annualTax,
      quarterlyPayment,
      seTax,
      federalTax,
      qbiDeduction,
      netIncome,
      ytdIncome,
      ytdDeductibleExpenses,
    });
  } catch (error) {
    console.error("[GET /api/tax/estimate]", error);
    return NextResponse.json({ error: "Failed to calculate tax estimate" }, { status: 500 });
  }
}
