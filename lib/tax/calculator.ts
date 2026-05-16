/**
 * Tax Calculator — Pure Functions
 *
 * All functions are pure (no side effects, no DB calls).
 * Based on 2024 US federal tax rules for self-employed individuals.
 *
 * Key rules applied:
 * - Self-employment tax: 15.3% on 92.35% of net SE income (the 92.35% accounts
 *   for the employer-half deduction: 1 - 7.65% = 92.35%)
 * - Social Security portion (12.4%) caps at the 2024 wage base: $168,600
 * - Medicare portion (2.9%) has no cap
 * - QBI deduction: 20% of net self-employment income (simplified — full rules
 *   have W-2 wage and property limitations not needed for prototype)
 * - Federal income tax uses 2024 tax brackets with standard deductions
 * - SE tax deduction: half of SE tax is deductible from gross income
 */

export type FilingStatus =
  | "SINGLE"
  | "MARRIED_FILING_JOINTLY"
  | "MARRIED_FILING_SEPARATELY"
  | "HEAD_OF_HOUSEHOLD";

export type ExpenseCategory =
  | "ADVERTISING"
  | "CAR_TRUCK"
  | "COMMISSIONS"
  | "CONTRACT_LABOR"
  | "DEPRECIATION"
  | "INSURANCE"
  | "LEGAL_PROFESSIONAL"
  | "OFFICE_EXPENSE"
  | "RENT_LEASE"
  | "REPAIRS"
  | "SUPPLIES"
  | "TAXES_LICENSES"
  | "TRAVEL"
  | "MEALS"
  | "UTILITIES"
  | "HOME_OFFICE"
  | "OTHER";

export interface QuarterDeadline {
  quarter: 1 | 2 | 3 | 4;
  /** Period covered: income earned during these months */
  periodLabel: string;
  deadline: Date;
  daysRemaining: number;
  isPast: boolean;
}

// ─────────────────────────────────────────────
// Constants (2024 tax year)
// ─────────────────────────────────────────────

/** Social Security wage base for 2024 */
const SS_WAGE_BASE_2024 = 168_600;

/** SE tax rates */
const SS_RATE = 0.124; // Social Security: 12.4%
const MEDICARE_RATE = 0.029; // Medicare: 2.9%

/**
 * The 92.35% factor: self-employed pay both employer and employee halves
 * of FICA. To determine "net earnings from self-employment", multiply gross
 * by 0.9235 (i.e., 1 - 0.0765, the employee half).
 */
const SE_NET_FACTOR = 0.9235;

/** 2024 standard deductions */
const STANDARD_DEDUCTIONS: Record<FilingStatus, number> = {
  SINGLE: 14_600,
  MARRIED_FILING_JOINTLY: 29_200,
  MARRIED_FILING_SEPARATELY: 14_600,
  HEAD_OF_HOUSEHOLD: 21_900,
};

/**
 * 2024 federal income tax brackets.
 * Each entry: [upper bound of bracket, marginal rate]
 * The last entry has Infinity as the upper bound.
 */
const TAX_BRACKETS: Record<FilingStatus, [number, number][]> = {
  SINGLE: [
    [11_600, 0.10],
    [47_150, 0.12],
    [100_525, 0.22],
    [191_950, 0.24],
    [243_725, 0.32],
    [609_350, 0.35],
    [Infinity, 0.37],
  ],
  MARRIED_FILING_JOINTLY: [
    [23_200, 0.10],
    [94_300, 0.12],
    [201_050, 0.22],
    [383_900, 0.24],
    [487_450, 0.32],
    [731_200, 0.35],
    [Infinity, 0.37],
  ],
  MARRIED_FILING_SEPARATELY: [
    [11_600, 0.10],
    [47_150, 0.12],
    [100_525, 0.22],
    [191_950, 0.24],
    [243_725, 0.32],
    [365_600, 0.35],
    [Infinity, 0.37],
  ],
  HEAD_OF_HOUSEHOLD: [
    [16_550, 0.10],
    [63_100, 0.12],
    [100_500, 0.22],
    [191_950, 0.24],
    [243_700, 0.32],
    [609_350, 0.35],
    [Infinity, 0.37],
  ],
};

// ─────────────────────────────────────────────
// Core Tax Functions
// ─────────────────────────────────────────────

/**
 * Calculate self-employment tax on net self-employment income.
 *
 * @param grossIncome - Total gross self-employment income (before expenses)
 * @returns SE tax amount in USD (rounded to 2 decimal places)
 */
export function calculateSETax(grossIncome: number): number {
  if (grossIncome <= 400) return 0;

  const netSEIncome = grossIncome * SE_NET_FACTOR;

  // Social Security: 12.4% up to the wage base
  const ssTaxableWages = Math.min(netSEIncome, SS_WAGE_BASE_2024);
  const ssTax = ssTaxableWages * SS_RATE;

  // Medicare: 2.9% on all net SE income (no cap)
  const medicareTax = netSEIncome * MEDICARE_RATE;

  return round2(ssTax + medicareTax);
}

/**
 * Calculate federal income tax using 2024 tax brackets.
 *
 * Applies the standard deduction before calculating tax.
 *
 * @param grossIncome - Adjusted gross income (after SE deductions)
 * @param filingStatus - Tax filing status
 * @returns Federal income tax in USD (rounded to 2 decimal places)
 */
export function calculateFederalIncomeTax(
  grossIncome: number,
  filingStatus: FilingStatus
): number {
  const standardDeduction = STANDARD_DEDUCTIONS[filingStatus];
  const taxableIncome = Math.max(0, grossIncome - standardDeduction);

  if (taxableIncome <= 0) return 0;

  const brackets = TAX_BRACKETS[filingStatus];
  let tax = 0;
  let previousUpperBound = 0;

  for (const [upperBound, rate] of brackets) {
    if (taxableIncome <= previousUpperBound) break;

    const bracketIncome = Math.min(taxableIncome, upperBound) - previousUpperBound;
    tax += bracketIncome * rate;
    previousUpperBound = upperBound;

    if (upperBound === Infinity) break;
  }

  return round2(tax);
}

/**
 * Calculate the Qualified Business Income (QBI) deduction.
 *
 * Simplified: 20% of positive net self-employment income.
 * (Full rules include W-2 wage and property limitations.)
 *
 * @param netIncome - Net business income (after deductible expenses)
 * @returns QBI deduction amount in USD
 */
export function calculateQBIDeduction(netIncome: number): number {
  if (netIncome <= 0) return 0;
  return round2(netIncome * 0.20);
}

/**
 * Calculate total estimated annual federal tax liability for a self-employed person.
 *
 * Formula:
 *   1. SE Tax = calculateSETax(grossIncome)
 *   2. SE Tax Deduction = SE Tax / 2  (employer-half is deductible)
 *   3. QBI Deduction = calculateQBIDeduction(netIncome)
 *   4. Adjusted Gross = grossIncome - SE Tax Deduction - QBI Deduction
 *   5. Federal Tax = calculateFederalIncomeTax(Adjusted Gross, filingStatus)
 *   6. Total = SE Tax + Federal Tax
 *
 * @param grossIncome - Total gross self-employment income
 * @param filingStatus - Tax filing status
 * @returns Total estimated annual tax in USD
 */
export function calculateEstimatedAnnualTax(
  grossIncome: number,
  filingStatus: FilingStatus
): number {
  if (grossIncome <= 0) return 0;

  const seTax = calculateSETax(grossIncome);
  const seTaxDeduction = seTax / 2; // Employer-half SE tax is deductible
  const qbiDeduction = calculateQBIDeduction(grossIncome);

  const adjustedGrossIncome = grossIncome - seTaxDeduction - qbiDeduction;
  const federalTax = calculateFederalIncomeTax(adjustedGrossIncome, filingStatus);

  return round2(seTax + federalTax);
}

/**
 * Calculate the recommended quarterly estimated tax payment.
 *
 * @param annualTax - Total estimated annual tax
 * @returns Quarterly payment amount (annualTax / 4)
 */
export function calculateQuarterlyPayment(annualTax: number): number {
  return round2(annualTax / 4);
}

/**
 * Calculate the "tax jar" — how much you should currently have set aside.
 *
 * Based on how many months have elapsed in the tax year relative to
 * your total estimated annual liability, minus payments already made.
 *
 * @param annualTax - Total estimated annual tax liability
 * @param monthsElapsed - How many months into the tax year (0–12)
 * @param paymentsMade - Total estimated tax payments already submitted to IRS
 * @returns Amount still needed in the tax jar (0 if overpaid)
 */
export function calculateTaxJar(
  annualTax: number,
  monthsElapsed: number,
  paymentsMade: number
): number {
  const prorataTax = annualTax * (monthsElapsed / 12);
  const jarAmount = prorataTax - paymentsMade;
  return Math.max(0, round2(jarAmount));
}

/**
 * Calculate the "safe to spend" amount — what's left after setting aside
 * tax obligations and covering business expenses.
 *
 * @param totalIncome - Total income received
 * @param taxJar - Amount that should be reserved for taxes
 * @param expenses - Total business expenses already incurred
 * @returns Safe-to-spend amount (0 if obligations exceed income)
 */
export function calculateSafeToSpend(
  totalIncome: number,
  taxJar: number,
  expenses: number
): number {
  const available = totalIncome - taxJar - expenses;
  return Math.max(0, round2(available));
}

/**
 * Calculate the IRS-deductible portion of an expense.
 *
 * Rules:
 * - MEALS: only 50% deductible per IRS rules
 * - HOME_OFFICE: percentage of home used for business
 * - All others: 100% deductible (or custom percentage if provided)
 *
 * @param amount - Total expense amount
 * @param category - IRS expense category
 * @param customPct - Optional custom deductible percentage (0–100)
 * @returns Deductible amount in USD
 */
export function calculateDeductibleExpenseAmount(
  amount: number,
  category: ExpenseCategory,
  customPct?: number
): number {
  if (customPct !== undefined) {
    return round2(amount * (customPct / 100));
  }
  if (category === "MEALS") {
    return round2(amount * 0.5);
  }
  return round2(amount);
}

/**
 * Get the IRS quarterly estimated tax payment deadlines for a given year.
 *
 * 2024 deadlines:
 * - Q1 (Jan–Mar income): April 15
 * - Q2 (Apr–May income): June 17 (adjusted from 15 — falls on weekend)
 * - Q3 (Jun–Aug income): September 16 (adjusted from 15 — falls on weekend)
 * - Q4 (Sep–Dec income): January 15 of following year
 *
 * Note: When the deadline falls on a weekend or federal holiday, it moves
 * to the next business day. This implementation uses fixed dates per year
 * for the prototype.
 *
 * @param year - Tax year (e.g. 2024)
 * @returns Array of 4 quarter deadlines with days remaining
 */
export function getQuarterDeadlines(year: number): QuarterDeadline[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const deadlines: Array<Omit<QuarterDeadline, "daysRemaining" | "isPast">> = [
    {
      quarter: 1,
      periodLabel: "Jan – Mar",
      deadline: new Date(year, 3, 15), // April 15
    },
    {
      quarter: 2,
      periodLabel: "Apr – May",
      deadline: new Date(year, 5, 17), // June 17 (2024 adjusted)
    },
    {
      quarter: 3,
      periodLabel: "Jun – Aug",
      deadline: new Date(year, 8, 16), // September 16 (2024 adjusted)
    },
    {
      quarter: 4,
      periodLabel: "Sep – Dec",
      deadline: new Date(year + 1, 0, 15), // January 15 of next year
    },
  ];

  return deadlines.map((d) => {
    const msPerDay = 1000 * 60 * 60 * 24;
    const daysRemaining = Math.ceil(
      (d.deadline.getTime() - today.getTime()) / msPerDay
    );
    return {
      ...d,
      quarter: d.quarter as 1 | 2 | 3 | 4,
      daysRemaining,
      isPast: daysRemaining < 0,
    };
  });
}

/**
 * Get the current IRS tax quarter based on calendar month.
 *
 * IRS quarters:
 * - Q1: January–March
 * - Q2: April–May
 * - Q3: June–August
 * - Q4: September–December
 *
 * @param date - Date to check (defaults to today)
 * @returns Quarter number (1–4)
 */
export function getCurrentQuarter(date: Date = new Date()): 1 | 2 | 3 | 4 {
  const month = date.getMonth() + 1; // 1-indexed
  if (month <= 3) return 1;
  if (month <= 5) return 2;
  if (month <= 8) return 3;
  return 4;
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

/** Round a number to 2 decimal places */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
