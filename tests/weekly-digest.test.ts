import { describe, it, expect } from "vitest";
import { generateWeeklyDigests } from "../src/lib/weekly-digest";
import type { Transaction } from "../src/lib/types";

function tx(overrides: Partial<Transaction> & { date: string; amount: number; description?: string }): Transaction {
  return {
    id: Math.random().toString(36).slice(2),
    accountId: "acc1",
    category: "Food & Dining",
    isRecurring: false,
    description: overrides.description || "Test",
    ...overrides,
  };
}

// Helper: get a Monday date string N weeks ago
function mondayWeeksAgo(n: number): string {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff - n * 7);
  return d.toISOString().split("T")[0];
}

function dateInWeek(mondayStr: string, dayOffset: number): string {
  const d = new Date(mondayStr + "T12:00:00");
  d.setDate(d.getDate() + dayOffset);
  return d.toISOString().split("T")[0];
}

describe("generateWeeklyDigests", () => {
  it("returns empty array for no transactions", () => {
    expect(generateWeeklyDigests([])).toEqual([]);
  });

  it("ignores current week transactions", () => {
    const today = new Date().toISOString().split("T")[0];
    const result = generateWeeklyDigests([tx({ date: today, amount: -50 })]);
    expect(result.length).toBe(0);
  });

  it("generates a digest for last week", () => {
    const mon = mondayWeeksAgo(1);
    const txs = [
      tx({ date: dateInWeek(mon, 0), amount: 5000, category: "Salary", description: "Salary" }),
      tx({ date: dateInWeek(mon, 1), amount: -200, category: "Food & Dining", description: "Groceries" }),
      tx({ date: dateInWeek(mon, 3), amount: -100, category: "Transport", description: "Uber" }),
      tx({ date: dateInWeek(mon, 5), amount: -50, category: "Entertainment", description: "Movie" }),
    ];
    const digests = generateWeeklyDigests(txs);
    expect(digests.length).toBe(1);

    const d = digests[0];
    expect(d.totalIncome).toBe(5000);
    expect(d.totalExpenses).toBe(350);
    expect(d.netSavings).toBe(4650);
    expect(d.transactionCount).toBe(4);
    expect(d.savingsRatePct).toBeCloseTo(93, 0);
    expect(d.avgDailySpend).toBe(50);
  });

  it("computes top categories correctly", () => {
    const mon = mondayWeeksAgo(1);
    const txs = [
      tx({ date: dateInWeek(mon, 0), amount: -300, category: "Food & Dining" }),
      tx({ date: dateInWeek(mon, 1), amount: -200, category: "Food & Dining" }),
      tx({ date: dateInWeek(mon, 2), amount: -150, category: "Transport" }),
      tx({ date: dateInWeek(mon, 3), amount: -50, category: "Entertainment" }),
    ];
    const d = generateWeeklyDigests(txs)[0];
    expect(d.topCategories.length).toBe(3);
    expect(d.topCategories[0].name).toBe("Food & Dining");
    expect(d.topCategories[0].amount).toBe(500);
    expect(d.topCategories[1].name).toBe("Transport");
    expect(d.topCategories[2].name).toBe("Entertainment");
  });

  it("identifies largest expense", () => {
    const mon = mondayWeeksAgo(1);
    const txs = [
      tx({ date: dateInWeek(mon, 0), amount: -50, description: "Coffee" }),
      tx({ date: dateInWeek(mon, 1), amount: -1800, description: "Rent" }),
      tx({ date: dateInWeek(mon, 2), amount: -30, description: "Lunch" }),
    ];
    const d = generateWeeklyDigests(txs)[0];
    expect(d.largestExpense).not.toBeNull();
    expect(d.largestExpense!.description).toBe("Rent");
    expect(d.largestExpense!.amount).toBe(1800);
  });

  it("computes week-over-week deltas", () => {
    const week1Mon = mondayWeeksAgo(2);
    const week2Mon = mondayWeeksAgo(1);
    const txs = [
      // Week 1: income 3000, expenses 1000
      tx({ date: dateInWeek(week1Mon, 0), amount: 3000 }),
      tx({ date: dateInWeek(week1Mon, 1), amount: -1000 }),
      // Week 2: income 4000, expenses 1500
      tx({ date: dateInWeek(week2Mon, 0), amount: 4000 }),
      tx({ date: dateInWeek(week2Mon, 1), amount: -1500 }),
    ];
    const digests = generateWeeklyDigests(txs);
    expect(digests.length).toBe(2);
    // Most recent first
    const recent = digests[0];
    expect(recent.incomeVsLastWeek).toBe(1000); // 4000 - 3000
    expect(recent.expensesVsLastWeek).toBe(500); // 1500 - 1000
  });

  it("returns digests in reverse chronological order", () => {
    const txs = [
      tx({ date: dateInWeek(mondayWeeksAgo(3), 0), amount: -10 }),
      tx({ date: dateInWeek(mondayWeeksAgo(1), 0), amount: -20 }),
      tx({ date: dateInWeek(mondayWeeksAgo(2), 0), amount: -30 }),
    ];
    const digests = generateWeeklyDigests(txs);
    expect(digests.length).toBe(3);
    expect(digests[0].weekStart > digests[1].weekStart).toBe(true);
    expect(digests[1].weekStart > digests[2].weekStart).toBe(true);
  });

  it("respects maxWeeks limit", () => {
    const txs: Transaction[] = [];
    for (let w = 1; w <= 20; w++) {
      txs.push(tx({ date: dateInWeek(mondayWeeksAgo(w), 0), amount: -100 }));
    }
    const digests = generateWeeklyDigests(txs, 5);
    expect(digests.length).toBe(5);
  });

  it("handles all-income week (no expenses)", () => {
    const mon = mondayWeeksAgo(1);
    const txs = [tx({ date: dateInWeek(mon, 0), amount: 5000 })];
    const d = generateWeeklyDigests(txs)[0];
    expect(d.totalExpenses).toBe(0);
    expect(d.netSavings).toBe(5000);
    expect(d.savingsRatePct).toBe(100);
    expect(d.largestExpense).toBeNull();
    expect(d.topCategories.length).toBe(0);
  });

  it("handles all-expense week (no income)", () => {
    const mon = mondayWeeksAgo(1);
    const txs = [
      tx({ date: dateInWeek(mon, 0), amount: -200 }),
      tx({ date: dateInWeek(mon, 2), amount: -300 }),
    ];
    const d = generateWeeklyDigests(txs)[0];
    expect(d.totalIncome).toBe(0);
    expect(d.totalExpenses).toBe(500);
    expect(d.netSavings).toBe(-500);
    expect(d.savingsRatePct).toBe(0);
  });

  it("generates meaningful insight text", () => {
    const mon = mondayWeeksAgo(1);
    const txs = [
      tx({ date: dateInWeek(mon, 0), amount: 5000, category: "Salary" }),
      tx({ date: dateInWeek(mon, 1), amount: -400, category: "Food & Dining" }),
    ];
    const d = generateWeeklyDigests(txs)[0];
    expect(d.insight.length).toBeGreaterThan(0);
    expect(d.insight).toContain("saved");
  });

  it("has correct week labels and structure", () => {
    const mon = mondayWeeksAgo(1);
    const txs = [tx({ date: dateInWeek(mon, 0), amount: -50 })];
    const d = generateWeeklyDigests(txs)[0];
    expect(d.weekLabel).toContain("–");
    expect(d.id).toMatch(/^digest-/);
    // weekStart should be a valid ISO date
    expect(d.weekStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("assigns unique ids per digest", () => {
    const txs = [
      tx({ date: dateInWeek(mondayWeeksAgo(1), 0), amount: -10 }),
      tx({ date: dateInWeek(mondayWeeksAgo(2), 0), amount: -20 }),
    ];
    const digests = generateWeeklyDigests(txs);
    const ids = digests.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
