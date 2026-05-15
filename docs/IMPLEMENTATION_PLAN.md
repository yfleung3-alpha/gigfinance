# GigFinance Prototype — Implementation Plan

**Goal:** Build a local-runnable prototype of the AI Financial Coach for Gig Workers.

**Architecture:**
- Next.js 14 App Router (TypeScript) — frontend + API routes in one app
- PostgreSQL (Homebrew) — local database
- Prisma ORM — type-safe DB access + migrations
- Vitest — unit & integration tests (TDD)
- React Testing Library — component tests
- Tailwind CSS + shadcn/ui — UI
- Recharts — financial charts

**TDD approach:** Every domain function and API route has a failing test written first.

---

## Phase 1: Infrastructure Setup

### Task 1.1: Install PostgreSQL + create database
```bash
brew install postgresql@17
brew services start postgresql@17
createdb gigfinance_dev
createdb gigfinance_test
```

### Task 1.2: Scaffold Next.js app
```bash
mkdir -p ~/workspace/hermes/gigfinance
cd ~/workspace/hermes/gigfinance
npx create-next-app@latest . --typescript --tailwind --app --no-src-dir --import-alias "@/*"
npm install prisma @prisma/client
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event
npm install recharts date-fns
npm install @ai-sdk/openai ai   # Vercel AI SDK for AI coach
```

---

## Phase 2: Database Schema (TDD)

### Task 2.1: Prisma schema
File: `prisma/schema.prisma`

Models:
- `User` — user profile (name, state, filingStatus)
- `Income` — income entries (amount, source, date, description)
- `Expense` — expenses (amount, category IRS code, description, date, isBusinessExpense)
- `TaxPayment` — quarterly tax payments made (quarter, year, amount, paidAt)

### Task 2.2: Run migration
```bash
npx prisma migrate dev --name init
npx prisma generate
```

---

## Phase 3: Tax Calculation Engine (TDD — Pure Functions)

File: `lib/tax/calculator.ts`
Tests: `lib/tax/__tests__/calculator.test.ts`

Functions (all pure, all TDD):

1. `calculateSETax(netIncome: number): number`
   - 15.3% on net self-employment income above $400

2. `calculateFederalIncomeTax(taxableIncome: number, filingStatus: FilingStatus): number`
   - 2024 tax brackets

3. `calculateQBIDeduction(netIncome: number): number`
   - 20% qualified business income deduction

4. `calculateEstimatedAnnualTax(netIncome: number, filingStatus: FilingStatus): number`
   - SE tax + federal income tax - QBI deduction

5. `calculateQuarterlyPayment(annualTax: number): number`
   - Annual tax / 4

6. `calculateTaxJar(annualTax: number, monthsElapsed: number, paymentsMade: number): number`
   - Running amount you should have set aside right now

7. `calculateSafeToSpend(totalIncome: number, taxJar: number, expensesThisMonth: number): number`
   - What's actually safe to spend

8. `getQuarterDeadlines(year: number): QuarterDeadline[]`
   - Returns Q1–Q4 deadlines with days remaining

---

## Phase 4: API Routes (TDD)

### 4.1: `GET/POST /api/income`
Tests: verify income is saved, returned with correct totals

### 4.2: `GET/POST /api/expenses`
Tests: IRS category validation, totals by category

### 4.3: `GET /api/dashboard`
Returns: totalIncome, totalExpenses, taxJar, safeToSpend, quarterDeadlines, recentTransactions

### 4.4: `GET /api/tax/estimate`
Returns: full tax breakdown — SE tax, federal, QBI, quarterly payment, tax jar

---

## Phase 5: UI

### 5.1: Dashboard page (`app/page.tsx`)
- Safe-to-spend hero number (big, prominent)
- Tax jar progress bar
- Next quarterly deadline countdown
- Income/expense summary cards
- Recent transactions list

### 5.2: Income page (`app/income/page.tsx`)
- Add income form (amount, source, date, description)
- Income history table
- Monthly income chart (Recharts bar chart)

### 5.3: Expenses page (`app/expenses/page.tsx`)
- Add expense form (amount, IRS category dropdown, description, date)
- Expenses by category breakdown (donut chart)

### 5.4: Tax page (`app/tax/page.tsx`)
- Full tax breakdown card
- Tax jar visual
- Quarterly deadlines timeline
- Payment history

### 5.5: AI Coach panel (sidebar/floating)
- 2–3 AI-generated insights based on current financial state
- Uses mock insights for demo (real OpenAI optional via env var)

---

## IRS Expense Categories (Schedule C)
- `ADVERTISING` — Advertising
- `CAR_TRUCK` — Car and truck expenses
- `COMMISSIONS` — Commissions and fees
- `CONTRACT_LABOR` — Contract labor
- `DEPRECIATION` — Depreciation
- `INSURANCE` — Insurance (other than health)
- `LEGAL_PROFESSIONAL` — Legal and professional services
- `OFFICE_EXPENSE` — Office expense
- `RENT_LEASE` — Rent or lease
- `REPAIRS` — Repairs and maintenance
- `SUPPLIES` — Supplies
- `TAXES_LICENSES` — Taxes and licenses
- `TRAVEL` — Travel
- `MEALS` — Meals (50% deductible)
- `UTILITIES` — Utilities
- `HOME_OFFICE` — Home office
- `OTHER` — Other expenses

---

## Running the Project
```bash
# Prerequisites: PostgreSQL running
# 1. Clone / enter project
cd ~/workspace/hermes/gigfinance

# 2. Install deps
npm install

# 3. Set up DB
cp .env.example .env.local
npx prisma migrate deploy
npx prisma db seed

# 4. Run tests
npm test

# 5. Start dev server
npm run dev
# → http://localhost:3000
```
