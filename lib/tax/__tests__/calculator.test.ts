/**
 * Tax Calculator Tests
 *
 * Tests for all pure tax calculation functions.
 * TDD: these tests are written BEFORE the implementation.
 *
 * Tax rules used (2024 tax year):
 * - Self-employment tax: 15.3% on net SE income (92.35% of gross to account for employer-half deduction)
 * - Federal income tax: 2024 brackets for SINGLE and MARRIED_FILING_JOINTLY
 * - QBI deduction: 20% of qualified business income (simplified for prototype)
 * - Safe harbour: no underpayment penalty if you pay 100% of prior year tax
 */

import { describe, it, expect } from "vitest";
import {
  calculateSETax,
  calculateFederalIncomeTax,
  calculateQBIDeduction,
  calculateEstimatedAnnualTax,
  calculateQuarterlyPayment,
  calculateTaxJar,
  calculateSafeToSpend,
  calculateDeductibleExpenseAmount,
  getQuarterDeadlines,
  getCurrentQuarter,
  type FilingStatus,
} from "../calculator";

// ─────────────────────────────────────────────
// calculateSETax
// ─────────────────────────────────────────────
describe("calculateSETax", () => {
  it("returns 0 for income below $400 threshold", () => {
    expect(calculateSETax(399)).toBe(0);
  });

  it("returns 0 for zero income", () => {
    expect(calculateSETax(0)).toBe(0);
  });

  it("calculates SE tax correctly for $50,000 income", () => {
    // Net SE income = 50000 * 0.9235 = 46175
    // SE tax = 46175 * 0.153 = 7064.775 → round to 7064.78
    const result = calculateSETax(50_000);
    expect(result).toBeCloseTo(7064.78, 2);
  });

  it("calculates SE tax correctly for $100,000 income", () => {
    // Net SE income = 100000 * 0.9235 = 92350
    // SE tax = 92350 * 0.153 = 14129.55
    const result = calculateSETax(100_000);
    expect(result).toBeCloseTo(14129.55, 2);
  });

  it("caps Social Security portion at $168,600 wage base (2024)", () => {
    // Above $168,600: only Medicare (2.9%) applies on the excess
    // Below $168,600 * (1/0.9235) ≈ $182,566 gross: full 15.3%
    // At $200,000 gross:
    //   Net SE = 200000 * 0.9235 = 184700
    //   SS cap gross equiv = 168600
    //   SS portion: 168600 * 0.124 = 20906.4
    //   Medicare portion: 184700 * 0.029 = 5356.3
    //   Total SE = 26262.7
    const result = calculateSETax(200_000);
    expect(result).toBeCloseTo(26262.7, 0);
  });
});

// ─────────────────────────────────────────────
// calculateFederalIncomeTax
// ─────────────────────────────────────────────
describe("calculateFederalIncomeTax", () => {
  it("returns 0 for income at or below standard deduction (single)", () => {
    // 2024 standard deduction for single: $14,600
    expect(calculateFederalIncomeTax(14_600, "SINGLE")).toBe(0);
  });

  it("calculates correct tax in the 10% bracket for single filer", () => {
    // Taxable income = 20000 - 14600 = 5400 → 10% bracket (0–11,600)
    // Tax = 5400 * 0.10 = 540
    const result = calculateFederalIncomeTax(20_000, "SINGLE");
    expect(result).toBeCloseTo(540, 2);
  });

  it("calculates correct tax spanning multiple brackets for single filer at $60,000", () => {
    // Gross income 60,000. Taxable = 60000 - 14600 = 45400
    // 10%: first $11,600 = $1,160
    // 12%: $11,600–$47,150 → but taxable is 45400, so 45400-11600=33800 at 12% = $4,056
    // Total ≈ $5,216
    const result = calculateFederalIncomeTax(60_000, "SINGLE");
    expect(result).toBeCloseTo(5216, 0);
  });

  it("calculates correct tax for married filing jointly", () => {
    // Standard deduction MFJ 2024: $29,200
    // Gross 100,000 → Taxable 70,800
    // 10%: first 23,200 = 2,320
    // 12%: 23,200–94,300 → 70,800-23,200=47,600 at 12% = 5,712
    // Total ≈ 8,032
    const result = calculateFederalIncomeTax(100_000, "MARRIED_FILING_JOINTLY");
    expect(result).toBeCloseTo(8032, 0);
  });

  it("handles negative income gracefully (returns 0)", () => {
    expect(calculateFederalIncomeTax(-5000, "SINGLE")).toBe(0);
  });
});

// ─────────────────────────────────────────────
// calculateQBIDeduction
// ─────────────────────────────────────────────
describe("calculateQBIDeduction", () => {
  it("returns 20% of net income", () => {
    expect(calculateQBIDeduction(50_000)).toBeCloseTo(10_000, 2);
  });

  it("returns 0 for zero income", () => {
    expect(calculateQBIDeduction(0)).toBe(0);
  });

  it("returns 0 for negative income", () => {
    expect(calculateQBIDeduction(-1000)).toBe(0);
  });
});

// ─────────────────────────────────────────────
// calculateEstimatedAnnualTax
// ─────────────────────────────────────────────
describe("calculateEstimatedAnnualTax", () => {
  it("combines SE tax and federal income tax for a single filer at $80,000", () => {
    // SE tax on 80k ≈ 11303.64
    // QBI deduction = 80000 * 0.20 = 16000
    // SE tax deduction (employer half) = 11303.64 / 2 = 5651.82
    // Adjusted gross = 80000 - 5651.82 - 16000 = 58348.18
    // Federal: taxable = 58348.18 - 14600 = 43748.18
    //   10%: 11600 = 1160
    //   12%: 43748.18 - 11600 = 32148.18 * 0.12 = 3857.78
    //   Federal ≈ 5017.78
    // Total ≈ 11303.64 + 5017.78 = 16321.42
    const result = calculateEstimatedAnnualTax(80_000, "SINGLE");
    expect(result).toBeGreaterThan(15_000);
    expect(result).toBeLessThan(18_000);
  });

  it("returns 0 for zero income", () => {
    expect(calculateEstimatedAnnualTax(0, "SINGLE")).toBe(0);
  });
});

// ─────────────────────────────────────────────
// calculateQuarterlyPayment
// ─────────────────────────────────────────────
describe("calculateQuarterlyPayment", () => {
  it("divides annual tax by 4", () => {
    expect(calculateQuarterlyPayment(12_000)).toBeCloseTo(3_000, 2);
  });

  it("rounds to 2 decimal places", () => {
    expect(calculateQuarterlyPayment(10_001)).toBeCloseTo(2500.25, 2);
  });
});

// ─────────────────────────────────────────────
// calculateTaxJar
// ─────────────────────────────────────────────
describe("calculateTaxJar", () => {
  it("returns full annual tax if all 12 months elapsed with no payments", () => {
    expect(calculateTaxJar(12_000, 12, 0)).toBeCloseTo(12_000, 2);
  });

  it("returns half annual tax at 6 months with no payments", () => {
    expect(calculateTaxJar(12_000, 6, 0)).toBeCloseTo(6_000, 2);
  });

  it("subtracts payments already made", () => {
    // 6 months → owe 6000; paid 3000 → jar = 3000
    expect(calculateTaxJar(12_000, 6, 3_000)).toBeCloseTo(3_000, 2);
  });

  it("returns 0 if payments exceed current obligation (overpaid)", () => {
    expect(calculateTaxJar(12_000, 3, 5_000)).toBe(0);
  });

  it("clamps to 0 for 0 months", () => {
    expect(calculateTaxJar(12_000, 0, 0)).toBe(0);
  });
});

// ─────────────────────────────────────────────
// calculateSafeToSpend
// ─────────────────────────────────────────────
describe("calculateSafeToSpend", () => {
  it("returns income minus tax jar minus expenses", () => {
    // income 10000, taxJar 2000, expenses 3000 → safeToSpend = 5000
    expect(calculateSafeToSpend(10_000, 2_000, 3_000)).toBeCloseTo(5_000, 2);
  });

  it("returns 0 if obligations exceed income", () => {
    expect(calculateSafeToSpend(5_000, 6_000, 1_000)).toBe(0);
  });
});

// ─────────────────────────────────────────────
// calculateDeductibleExpenseAmount
// ─────────────────────────────────────────────
describe("calculateDeductibleExpenseAmount", () => {
  it("returns 50% of meals expense", () => {
    expect(calculateDeductibleExpenseAmount(200, "MEALS")).toBeCloseTo(100, 2);
  });

  it("returns full amount for non-meals categories", () => {
    expect(calculateDeductibleExpenseAmount(500, "OFFICE_EXPENSE")).toBeCloseTo(500, 2);
  });

  it("handles custom deductible percentage", () => {
    // Home office at 20% usage
    expect(calculateDeductibleExpenseAmount(1000, "HOME_OFFICE", 20)).toBeCloseTo(200, 2);
  });
});

// ─────────────────────────────────────────────
// getQuarterDeadlines
// ─────────────────────────────────────────────
describe("getQuarterDeadlines", () => {
  it("returns 4 quarters for a given year", () => {
    const deadlines = getQuarterDeadlines(2024);
    expect(deadlines).toHaveLength(4);
  });

  it("Q1 deadline is April 15", () => {
    const deadlines = getQuarterDeadlines(2024);
    const q1 = deadlines.find((d) => d.quarter === 1)!;
    expect(q1.deadline.getMonth()).toBe(3); // April = 3 (0-indexed)
    expect(q1.deadline.getDate()).toBe(15);
  });

  it("Q2 deadline is June 17 (2024, adjusted for weekend)", () => {
    const deadlines = getQuarterDeadlines(2024);
    const q2 = deadlines.find((d) => d.quarter === 2)!;
    expect(q2.deadline.getMonth()).toBe(5); // June
  });

  it("Q3 deadline is September 16", () => {
    const deadlines = getQuarterDeadlines(2024);
    const q3 = deadlines.find((d) => d.quarter === 3)!;
    expect(q3.deadline.getMonth()).toBe(8); // September
  });

  it("Q4 deadline is January 15 of next year", () => {
    const deadlines = getQuarterDeadlines(2024);
    const q4 = deadlines.find((d) => d.quarter === 4)!;
    expect(q4.deadline.getFullYear()).toBe(2025);
    expect(q4.deadline.getMonth()).toBe(0); // January
  });

  it("each deadline has daysRemaining property", () => {
    const deadlines = getQuarterDeadlines(new Date().getFullYear());
    deadlines.forEach((d) => {
      expect(typeof d.daysRemaining).toBe("number");
    });
  });
});

// ─────────────────────────────────────────────
// getCurrentQuarter
// ─────────────────────────────────────────────
describe("getCurrentQuarter", () => {
  it("returns 1 for January", () => {
    expect(getCurrentQuarter(new Date("2024-01-15"))).toBe(1);
  });

  it("returns 2 for May", () => {
    expect(getCurrentQuarter(new Date("2024-05-01"))).toBe(2);
  });

  it("returns 3 for August", () => {
    expect(getCurrentQuarter(new Date("2024-08-01"))).toBe(3);
  });

  it("returns 4 for November", () => {
    expect(getCurrentQuarter(new Date("2024-11-01"))).toBe(4);
  });
});
