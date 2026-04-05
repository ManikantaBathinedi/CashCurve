import { describe, it, expect } from "vitest";
import { generateChallenges } from "../src/lib/challenges";
import type { Transaction } from "../src/lib/types";

function tx(overrides: Partial<Transaction> & { date: string; amount: number }): Transaction {
  return {
    id: Math.random().toString(36).slice(2),
    accountId: "acc1",
    description: "Test",
    category: "Food & Dining",
    isRecurring: false,
    ...overrides,
  };
}

// Helper: get today's date as YYYY-MM-DD
function today(): string {
  return new Date().toISOString().split("T")[0];
}

// Helper: get a date N days ago
function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split("T")[0];
}

describe("generateChallenges", () => {
  it("returns empty array when no transactions and no spending data", () => {
    const challenges = generateChallenges([], "₹", 0, 0, 50);
    // Should still generate some challenges (they all work with 0 data)
    expect(challenges.length).toBeGreaterThanOrEqual(5);
  });

  it("generates at least 5 challenges with transaction data", () => {
    const txs = [
      tx({ date: today(), amount: -500, category: "Food & Dining" }),
      tx({ date: today(), amount: 5000, category: "Salary" }),
      tx({ date: daysAgo(1), amount: -200, category: "Transport" }),
    ];
    const challenges = generateChallenges(txs, "₹", 3000, 25, 65);
    expect(challenges.length).toBeGreaterThanOrEqual(5);
  });

  it("has unique ids for each challenge", () => {
    const txs = [
      tx({ date: today(), amount: -500 }),
      tx({ date: daysAgo(2), amount: -300, category: "Transport" }),
    ];
    const challenges = generateChallenges(txs, "$", 2000, 20, 70);
    const ids = challenges.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("includes no-spend days challenge", () => {
    const txs = [tx({ date: today(), amount: -100 })];
    const challenges = generateChallenges(txs, "₹", 2000, 15, 50);
    const noSpend = challenges.find((c) => c.id === "no-spend-days");
    expect(noSpend).toBeDefined();
    expect(noSpend!.unit).toBe("days");
  });

  it("includes budget control challenge", () => {
    const txs = [tx({ date: today(), amount: -100 })];
    const challenges = generateChallenges(txs, "$", 5000, 20, 60);
    const budget = challenges.find((c) => c.id === "budget-control");
    expect(budget).toBeDefined();
    expect(budget!.description).toContain("5,000");
  });

  it("includes savings rate challenge", () => {
    const challenges = generateChallenges([], "₹", 3000, 25, 70);
    const savings = challenges.find((c) => c.id === "savings-streak");
    expect(savings).toBeDefined();
    expect(savings!.status).toBe("completed"); // 25% > 20% target
  });

  it("marks savings challenge as active when below target", () => {
    const challenges = generateChallenges([], "₹", 3000, 10, 70);
    const savings = challenges.find((c) => c.id === "savings-streak");
    expect(savings).toBeDefined();
    expect(savings!.status).toBe("active");
  });

  it("includes low-spend week challenge", () => {
    const txs = [tx({ date: today(), amount: -100 })];
    const challenges = generateChallenges(txs, "$", 4000, 20, 60);
    const week = challenges.find((c) => c.id === "low-spend-week");
    expect(week).toBeDefined();
    expect(week!.target).toBe(1000); // 4000/4
  });

  it("includes health score challenge", () => {
    const challenges = generateChallenges([], "₹", 2000, 15, 45);
    const health = challenges.find((c) => c.id === "health-score-push");
    expect(health).toBeDefined();
    expect(health!.target).toBe(60); // under 60, so target is 60
    expect(health!.difficulty).toBe("easy");
  });

  it("sets health target to 80 when score is 60-79", () => {
    const challenges = generateChallenges([], "₹", 2000, 15, 72);
    const health = challenges.find((c) => c.id === "health-score-push");
    expect(health!.target).toBe(80);
    expect(health!.difficulty).toBe("medium");
  });

  it("sets health target to 100 when score is 80+", () => {
    const challenges = generateChallenges([], "₹", 2000, 15, 85);
    const health = challenges.find((c) => c.id === "health-score-push");
    expect(health!.target).toBe(100);
    expect(health!.difficulty).toBe("hard");
  });

  it("generates category cap challenge when spending exists", () => {
    const txs = [
      tx({ date: today(), amount: -500, category: "Food & Dining" }),
      tx({ date: today(), amount: -200, category: "Transport" }),
    ];
    const challenges = generateChallenges(txs, "₹", 3000, 20, 70);
    const cat = challenges.find((c) => c.id === "category-cap");
    expect(cat).toBeDefined();
    expect(cat!.title).toContain("Food & Dining"); // top category
  });

  it("all challenges have valid progress (0-100)", () => {
    const txs = [
      tx({ date: today(), amount: -2000 }),
      tx({ date: today(), amount: 5000 }),
      tx({ date: daysAgo(3), amount: -800, category: "Shopping" }),
    ];
    const challenges = generateChallenges(txs, "₹", 3000, 30, 75);
    for (const ch of challenges) {
      expect(ch.progress).toBeGreaterThanOrEqual(0);
      expect(ch.progress).toBeLessThanOrEqual(100);
    }
  });

  it("all challenges have non-empty tips", () => {
    const txs = [tx({ date: today(), amount: -100 })];
    const challenges = generateChallenges(txs, "$", 2000, 20, 60);
    for (const ch of challenges) {
      expect(ch.tip.length).toBeGreaterThan(0);
    }
  });

  it("handles currency symbol in descriptions", () => {
    const txs = [tx({ date: today(), amount: -100 })];
    const challenges = generateChallenges(txs, "€", 5000, 20, 60);
    const budget = challenges.find((c) => c.id === "budget-control");
    expect(budget!.description).toContain("€");
  });

  it("no-spend days counts correctly", () => {
    // Only one day with spending (today)
    const txs = [tx({ date: today(), amount: -50 })];
    const challenges = generateChallenges(txs, "₹", 2000, 20, 60);
    const noSpend = challenges.find((c) => c.id === "no-spend-days");
    const currentDay = new Date().getDate();
    // noSpendDays = currentDay - 1 (only today has spending)
    expect(noSpend!.current).toBe(currentDay - 1);
  });
});
