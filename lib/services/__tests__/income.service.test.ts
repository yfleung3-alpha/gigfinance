/**
 * Income Service Tests
 *
 * Integration tests against the real test database.
 * Each test uses isolated data via a test user created per describe block.
 *
 * Run: npx vitest run lib/services/__tests__/income.service.test.ts
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { prisma } from "../../db/prisma";
import {
  createIncome,
  getIncomeByUser,
  getYearToDateIncome,
  getMonthlyIncomeTotals,
  deleteIncome,
} from "../income.service";

// Test user created once per describe block
let testUserId: string;

beforeAll(async () => {
  const user = await prisma.user.create({
    data: {
      name: "Test User Income",
      email: `income-test-${Date.now()}@example.com`,
      state: "CA",
      filingStatus: "SINGLE",
    },
  });
  testUserId = user.id;
});

afterAll(async () => {
  // Clean up test user and all related records (cascades via FK)
  await prisma.user.delete({ where: { id: testUserId } });
});

beforeEach(async () => {
  // Clear incomes before each test for isolation
  await prisma.income.deleteMany({ where: { userId: testUserId } });
});

describe("createIncome", () => {
  it("creates an income record with correct fields", async () => {
    const income = await createIncome({
      userId: testUserId,
      amount: 5000,
      source: "Acme Corp",
      description: "Logo design project",
      date: new Date("2024-03-15"),
    });

    expect(income.id).toBeDefined();
    expect(Number(income.amount)).toBe(5000);
    expect(income.source).toBe("Acme Corp");
    expect(income.description).toBe("Logo design project");
    expect(income.userId).toBe(testUserId);
  });

  it("creates income without optional description", async () => {
    const income = await createIncome({
      userId: testUserId,
      amount: 1500,
      source: "Upwork",
      date: new Date("2024-04-01"),
    });

    expect(income.description).toBeNull();
    expect(Number(income.amount)).toBe(1500);
  });
});

describe("getIncomeByUser", () => {
  it("returns all income for a user sorted by date descending", async () => {
    await createIncome({ userId: testUserId, amount: 1000, source: "Client A", date: new Date("2024-01-01") });
    await createIncome({ userId: testUserId, amount: 2000, source: "Client B", date: new Date("2024-03-01") });
    await createIncome({ userId: testUserId, amount: 3000, source: "Client C", date: new Date("2024-02-01") });

    const result = await getIncomeByUser(testUserId);

    expect(result.count).toBe(3);
    expect(result.totalAmount).toBeCloseTo(6000, 2);
    // Most recent first
    expect(result.items[0].source).toBe("Client B");
    expect(result.items[1].source).toBe("Client C");
    expect(result.items[2].source).toBe("Client A");
  });

  it("filters by date range", async () => {
    await createIncome({ userId: testUserId, amount: 1000, source: "Jan", date: new Date("2024-01-15") });
    await createIncome({ userId: testUserId, amount: 2000, source: "Jun", date: new Date("2024-06-15") });
    await createIncome({ userId: testUserId, amount: 3000, source: "Dec", date: new Date("2024-12-15") });

    const result = await getIncomeByUser(testUserId, {
      startDate: new Date("2024-02-01"),
      endDate: new Date("2024-07-31"),
    });

    expect(result.count).toBe(1);
    expect(result.items[0].source).toBe("Jun");
    expect(result.totalAmount).toBeCloseTo(2000, 2);
  });

  it("returns empty result for user with no income", async () => {
    const result = await getIncomeByUser(testUserId);
    expect(result.count).toBe(0);
    expect(result.totalAmount).toBe(0);
    expect(result.items).toHaveLength(0);
  });
});

describe("getYearToDateIncome", () => {
  it("sums income only for the specified year", async () => {
    await createIncome({ userId: testUserId, amount: 5000, source: "A", date: new Date("2024-06-01") });
    await createIncome({ userId: testUserId, amount: 3000, source: "B", date: new Date("2023-06-01") });

    const result = await getYearToDateIncome(testUserId, 2024);
    expect(result).toBeCloseTo(5000, 2);
  });

  it("returns 0 for a year with no income", async () => {
    const result = await getYearToDateIncome(testUserId, 2020);
    expect(result).toBe(0);
  });
});

describe("getMonthlyIncomeTotals", () => {
  it("returns 12 months of data", async () => {
    const result = await getMonthlyIncomeTotals(testUserId, 2024);
    expect(result).toHaveLength(12);
  });

  it("correctly sums income by month", async () => {
    await createIncome({ userId: testUserId, amount: 1000, source: "A", date: new Date("2024-01-10") });
    await createIncome({ userId: testUserId, amount: 2000, source: "B", date: new Date("2024-01-20") });
    await createIncome({ userId: testUserId, amount: 5000, source: "C", date: new Date("2024-06-15") });

    const result = await getMonthlyIncomeTotals(testUserId, 2024);

    const jan = result.find((m) => m.month === 1)!;
    const jun = result.find((m) => m.month === 6)!;
    const feb = result.find((m) => m.month === 2)!;

    expect(jan.total).toBeCloseTo(3000, 2);
    expect(jun.total).toBeCloseTo(5000, 2);
    expect(feb.total).toBe(0);
  });
});

describe("deleteIncome", () => {
  it("deletes an income record belonging to the user", async () => {
    const income = await createIncome({
      userId: testUserId,
      amount: 500,
      source: "To Delete",
      date: new Date(),
    });

    await deleteIncome(income.id, testUserId);

    const result = await getIncomeByUser(testUserId);
    expect(result.items.find((i) => i.id === income.id)).toBeUndefined();
  });

  it("does not delete income belonging to another user", async () => {
    const otherUser = await prisma.user.create({
      data: { name: "Other", email: `other-${Date.now()}@example.com`, state: "NY", filingStatus: "SINGLE" },
    });

    const income = await createIncome({
      userId: otherUser.id,
      amount: 500,
      source: "Other's income",
      date: new Date(),
    });

    // Attempt delete with wrong userId
    await deleteIncome(income.id, testUserId);

    // Income should still exist
    const found = await prisma.income.findUnique({ where: { id: income.id } });
    expect(found).not.toBeNull();

    // Clean up
    await prisma.user.delete({ where: { id: otherUser.id } });
  });
});
