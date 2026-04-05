import { describe, it, expect } from "vitest";
import {
  generateMonthReview,
  generateYearReview,
  getAvailablePeriods,
} from "../src/lib/review";
import type { Transaction } from "../src/lib/types";

function tx(
  overrides: Partial<Transaction> & { date: string; amount: number; description?: string },
): Transaction {
  return {
    id: Math.random().toString(36).slice(2),
    accountId: "acc1",
    category: "Food & Dining",
    isRecurring: false,
    description: overrides.description || "Test",
    ...overrides,
  };
}

const JAN_TXS = [
  tx({ date: "2025-01-05", amount: 5000, category: "Salary", description: "Salary" }),
  tx({ date: "2025-01-10", amount: -1000, category: "Rent", description: "Rent" }),
  tx({ date: "2025-01-15", amount: -300, category: "Food & Dining", description: "Groceries" }),
  tx({ date: "2025-01-20", amount: -200, category: "Transport", description: "Gas" }),
  tx({ date: "2025-01-25", amount: -100, category: "Entertainment", description: "Movie" }),
];

const FEB_TXS = [
  tx({ date: "2025-02-05", amount: 5000, category: "Salary", description: "Salary" }),
  tx({ date: "2025-02-10", amount: -1200, category: "Rent", description: "Rent" }),
  tx({ date: "2025-02-15", amount: -400, category: "Food & Dining", description: "Dinner" }),
  tx({ date: "2025-02-20", amount: -150, category: "Transport", description: "Uber" }),
];

const ALL_TXS = [...JAN_TXS, ...FEB_TXS];

describe("generateMonthReview", () => {
  it("computes income and expenses for a month", () => {
    const review = generateMonthReview(ALL_TXS, 2025, 0, []);
    expect(review.totalIncome).toBe(5000);
    expect(review.totalExpenses).toBe(1600);
    expect(review.netSavings).toBe(3400);
    expect(review.transactionCount).toBe(5);
    expect(review.type).toBe("month");
    expect(review.period).toBe("January 2025");
    expect(review.periodKey).toBe("2025-01");
  });

  it("calculates savings rate correctly", () => {
    const review = generateMonthReview(ALL_TXS, 2025, 0, []);
    expect(review.savingsRatePct).toBeCloseTo(68, 0);
  });

  it("computes average daily spend", () => {
    const review = generateMonthReview(ALL_TXS, 2025, 0, []);
    // Jan has 31 days, 1600 expenses → ~51.6/day
    expect(review.avgDailySpend).toBeCloseTo(1600 / 31, 1);
  });

  it("returns top categories sorted by amount", () => {
    const review = generateMonthReview(ALL_TXS, 2025, 0, []);
    expect(review.topCategories.length).toBeGreaterThanOrEqual(3);
    expect(review.topCategories[0].name).toBe("Rent");
    expect(review.topCategories[0].amount).toBe(1000);
    expect(review.topCategories[1].name).toBe("Food & Dining");
  });

  it("finds largest expense and income", () => {
    const review = generateMonthReview(ALL_TXS, 2025, 0, []);
    expect(review.largestExpense).not.toBeNull();
    expect(review.largestExpense!.description).toBe("Rent");
    expect(review.largestExpense!.amount).toBe(1000);

    expect(review.largestIncome).not.toBeNull();
    expect(review.largestIncome!.description).toBe("Salary");
    expect(review.largestIncome!.amount).toBe(5000);
  });

  it("computes delta vs previous month", () => {
    const review = generateMonthReview(ALL_TXS, 2025, 1, JAN_TXS);
    // Feb income 5000, Jan income 5000 → delta 0
    expect(review.incomeVsPrev).toBe(0);
    // Feb expenses 1750, Jan expenses 1600 → +150
    expect(review.expensesVsPrev).toBe(150);
  });

  it("handles month with no transactions", () => {
    const review = generateMonthReview(ALL_TXS, 2025, 5, []);
    expect(review.totalIncome).toBe(0);
    expect(review.totalExpenses).toBe(0);
    expect(review.transactionCount).toBe(0);
    expect(review.highlights).toContain("No transactions recorded for this period.");
  });

  it("generates highlights for positive savings", () => {
    const review = generateMonthReview(ALL_TXS, 2025, 0, []);
    expect(review.highlights.length).toBeGreaterThan(0);
    expect(review.highlights.some((h) => h.includes("saved"))).toBe(true);
  });

  it("generates highlights for negative savings", () => {
    const expensiveTxs = [
      tx({ date: "2025-03-01", amount: 1000, category: "Salary", description: "Salary" }),
      tx({ date: "2025-03-15", amount: -2000, category: "Rent", description: "Rent" }),
    ];
    const review = generateMonthReview(expensiveTxs, 2025, 2, []);
    expect(review.netSavings).toBeLessThan(0);
    expect(review.highlights.some((h) => h.includes("spent more"))).toBe(true);
  });

  it("has empty monthly trend for month reviews", () => {
    const review = generateMonthReview(ALL_TXS, 2025, 0, []);
    expect(review.monthlyTrend).toEqual([]);
  });
});

describe("generateYearReview", () => {
  it("aggregates all months in the year", () => {
    const review = generateYearReview(ALL_TXS, 2025, []);
    expect(review.totalIncome).toBe(10000);
    expect(review.totalExpenses).toBe(3350);
    expect(review.netSavings).toBe(6650);
    expect(review.type).toBe("year");
    expect(review.period).toBe("2025");
    expect(review.periodKey).toBe("2025");
    expect(review.transactionCount).toBe(9);
  });

  it("has monthly trend entries for each active month", () => {
    const review = generateYearReview(ALL_TXS, 2025, []);
    expect(review.monthlyTrend.length).toBe(2);
    expect(review.monthlyTrend[0].label).toBe("Jan");
    expect(review.monthlyTrend[0].income).toBe(5000);
    expect(review.monthlyTrend[0].expenses).toBe(1600);
    expect(review.monthlyTrend[1].label).toBe("Feb");
  });

  it("computes year-over-year delta", () => {
    const prevYearTxs = [
      tx({ date: "2024-06-01", amount: 4000, category: "Salary" }),
      tx({ date: "2024-06-15", amount: -1500, category: "Rent" }),
    ];
    const review = generateYearReview(ALL_TXS, 2025, prevYearTxs);
    expect(review.incomeVsPrev).toBe(10000 - 4000);
    expect(review.expensesVsPrev).toBe(3350 - 1500);
  });

  it("handles year with no transactions", () => {
    const review = generateYearReview(ALL_TXS, 2020, []);
    expect(review.transactionCount).toBe(0);
    expect(review.monthlyTrend).toEqual([]);
  });
});

describe("getAvailablePeriods", () => {
  it("returns empty array for no transactions", () => {
    expect(getAvailablePeriods([])).toEqual([]);
  });

  it("returns months in reverse chronological order", () => {
    const periods = getAvailablePeriods(ALL_TXS);
    const months = periods.filter((p) => p.type === "month");
    expect(months.length).toBe(2);
    expect(months[0].key).toBe("2025-02");
    expect(months[1].key).toBe("2025-01");
  });

  it("includes year period when >= 2 months of data", () => {
    const periods = getAvailablePeriods(ALL_TXS);
    const years = periods.filter((p) => p.type === "year");
    expect(years.length).toBe(1);
    expect(years[0].key).toBe("2025");
    expect(years[0].label).toBe("Year 2025");
  });

  it("does not include year period for single-month data", () => {
    const periods = getAvailablePeriods(JAN_TXS);
    const years = periods.filter((p) => p.type === "year");
    expect(years.length).toBe(0);
  });

  it("handles multi-year data", () => {
    const multiYear = [
      ...ALL_TXS,
      tx({ date: "2024-06-01", amount: 1000 }),
      tx({ date: "2024-07-01", amount: -500 }),
    ];
    const periods = getAvailablePeriods(multiYear);
    const months = periods.filter((p) => p.type === "month");
    const years = periods.filter((p) => p.type === "year");
    expect(months.length).toBe(4); // Jan 2025, Feb 2025, Jun 2024, Jul 2024
    expect(years.length).toBe(2); // 2025, 2024
  });
});
