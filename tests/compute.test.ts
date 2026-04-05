/**
 * Comprehensive CashCurve simulation tests.
 * Simulates real user behaviour: from first-time user to months of usage.
 */
import { describe, it, expect } from "vitest";
import { computeAll, computeHealthScore, monthKey, monthLabel, type ComputeInput } from "../src/lib/compute";
import type { HealthScoreBreakdown } from "../src/lib/compute";
import type { Account, Transaction, InvestmentHolding } from "../src/lib/types";
import type { RecurringTemplate } from "../src/lib/csv-parser";

// ── Helpers ──
let _id = 0;
function id() { return `test-${++_id}`; }

function makeAccount(overrides: Partial<Account> & Pick<Account, "name" | "type" | "balance">): Account {
  return { id: id(), institution: "Test Bank", createdAt: "2025-01-01T00:00:00Z", balanceUpdatedAt: "2025-01-01T00:00:00Z", ...overrides } as Account;
}

function makeTx(overrides: Partial<Transaction> & Pick<Transaction, "accountId" | "amount" | "date" | "category">): Transaction {
  return { id: id(), description: "Test tx", isRecurring: false, ...overrides };
}

function makeInvestment(overrides: Partial<InvestmentHolding> & Pick<InvestmentHolding, "name" | "units" | "buyPrice" | "currentPrice">): InvestmentHolding {
  return { id: id(), assetClass: "Stocks", buyDate: "2025-01-01T12:00:00Z", ...overrides };
}

function makeTemplate(overrides: Partial<RecurringTemplate> & Pick<RecurringTemplate, "description" | "amount" | "accountId" | "dayOfMonth">): RecurringTemplate {
  return { id: id(), category: "Subscriptions", isActive: true, createdAt: "2025-01-01T00:00:00Z", ...overrides };
}

function baseInput(overrides?: Partial<ComputeInput>): ComputeInput {
  return {
    accounts: [],
    transactions: [],
    investments: [],
    alerts: [],
    recurringTemplates: [],
    salarySettings: { enabled: false, amount: 0, dayOfMonth: 1 },
    now: new Date(2026, 2, 23, 12, 0, 0), // March 23, 2026 noon
    ...overrides,
  };
}

// ═══════════════════════════════════════════════
// 1. FIRST-TIME USER (empty state)
// ═══════════════════════════════════════════════
describe("First-time user (empty state)", () => {
  const result = computeAll(baseInput());

  it("net worth is 0 with no accounts", () => {
    expect(result.totalNetWorth).toBe(0);
  });

  it("all income/expense values are 0", () => {
    expect(result.currentMonthIncome).toBe(0);
    expect(result.currentMonthExpenses).toBe(0);
    expect(result.currentMonthNet).toBe(0);
    expect(result.lastMonthIncome).toBe(0);
    expect(result.lastMonthExpenses).toBe(0);
  });

  it("savings rate is 0", () => {
    expect(result.savingsRate).toBe(0);
  });

  it("financial score uses 5-factor model (no expenses → 0 runway, no savings)", () => {
    // savings=0, runway=0, debt=20 (no debt), budget=20 (no budgets set), invest=0
    expect(result.financialScore).toBe(40);
    expect(result.healthBreakdown.grade).toBe("C");
    expect(result.healthBreakdown.factors).toHaveLength(5);
  });

  it("forecast has 30 days", () => {
    expect(result.forecast.days).toHaveLength(30);
  });

  it("forecast starts at balance 0", () => {
    expect(result.forecast.days[0].balance).toBe(0);
    expect(result.forecast.days[0].isToday).toBe(true);
  });

  it("produces at least 6 monthly snapshots", () => {
    expect(result.monthlySnapshots.length).toBeGreaterThanOrEqual(6);
  });

  it("no unread alerts", () => {
    expect(result.unreadAlertCount).toBe(0);
  });
});

// ═══════════════════════════════════════════════
// 2. USER ADDS ACCOUNTS (ledger-based balances)
// ═══════════════════════════════════════════════
describe("Adding accounts", () => {
  const checking = makeAccount({ name: "Checking", type: "checking", balance: 5000 });
  const savings = makeAccount({ name: "Savings", type: "savings", balance: 15000 });
  const credit = makeAccount({ name: "Credit Card", type: "credit", balance: -2000 });

  const result = computeAll(baseInput({ accounts: [checking, savings, credit] }));

  it("computes net worth = sum of all balances (including negative)", () => {
    expect(result.totalNetWorth).toBe(5000 + 15000 + (-2000));
    expect(result.totalNetWorth).toBe(18000);
  });

  it("computed accounts preserve types and names", () => {
    expect(result.computedAccounts).toHaveLength(3);
    expect(result.computedAccounts.find(a => a.name === "Credit Card")!.balance).toBe(-2000);
  });

  it("adding a second savings boosts net worth", () => {
    const extra = makeAccount({ name: "Emergency", type: "savings", balance: 3000 });
    const r2 = computeAll(baseInput({ accounts: [checking, savings, credit, extra] }));
    expect(r2.totalNetWorth).toBe(21000);
  });
});

// ═══════════════════════════════════════════════
// 3. LEDGER MODEL — TRANSACTIONS MOVE BALANCES
// ═══════════════════════════════════════════════
describe("Ledger balance model", () => {
  const acct = makeAccount({ name: "Checking", type: "checking", balance: 1000 }); // opening

  it("income transaction increases computed balance", () => {
    const tx = makeTx({ accountId: acct.id, amount: 5000, date: "2026-03-01T12:00:00Z", category: "Salary" });
    const r = computeAll(baseInput({ accounts: [acct], transactions: [tx] }));
    expect(r.computedAccounts[0].balance).toBe(1000 + 5000);
  });

  it("expense transaction decreases computed balance", () => {
    const tx = makeTx({ accountId: acct.id, amount: -200, date: "2026-03-10T12:00:00Z", category: "Food & Dining" });
    const r = computeAll(baseInput({ accounts: [acct], transactions: [tx] }));
    expect(r.computedAccounts[0].balance).toBe(800);
  });

  it("multiple transactions accumulate correctly", () => {
    const txs = [
      makeTx({ accountId: acct.id, amount: 5000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: acct.id, amount: -1500, date: "2026-03-05T12:00:00Z", category: "Housing" }),
      makeTx({ accountId: acct.id, amount: -300, date: "2026-03-10T12:00:00Z", category: "Food & Dining" }),
      makeTx({ accountId: acct.id, amount: -50, date: "2026-03-15T12:00:00Z", category: "Subscriptions" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    expect(r.computedAccounts[0].balance).toBe(1000 + 5000 - 1500 - 300 - 50);
    expect(r.computedAccounts[0].balance).toBe(4150);
  });

  it("transfer transactions don't affect net worth", () => {
    const acct2 = makeAccount({ name: "Savings", type: "savings", balance: 5000 });
    const txs = [
      makeTx({ accountId: acct.id, amount: -1000, date: "2026-03-01T12:00:00Z", category: "Transfer" }),
      makeTx({ accountId: acct2.id, amount: 1000, date: "2026-03-01T12:00:00Z", category: "Transfer" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct, acct2], transactions: txs }));
    // Checking: 1000 - 1000 = 0, Savings: 5000 + 1000 = 6000
    expect(r.computedAccounts[0].balance).toBe(0);
    expect(r.computedAccounts[1].balance).toBe(6000);
    expect(r.totalNetWorth).toBe(6000); // unchanged total
  });

  it("transfers are excluded from income/expense totals", () => {
    const txs = [
      makeTx({ accountId: acct.id, amount: -1000, date: "2026-03-01T12:00:00Z", category: "Transfer" }),
      makeTx({ accountId: acct.id, amount: 5000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    expect(r.currentMonthIncome).toBe(5000);
    expect(r.currentMonthExpenses).toBe(0); // Transfer is NOT an expense
  });
});

// ═══════════════════════════════════════════════
// 4. INCOME & EXPENSE CALCULATIONS
// ═══════════════════════════════════════════════
describe("Income & expense calculations", () => {
  const acct = makeAccount({ name: "Checking", type: "checking", balance: 0 });
  // now = March 23 2026
  const marchTxs: Transaction[] = [
    makeTx({ accountId: acct.id, amount: 60000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
    makeTx({ accountId: acct.id, amount: -15000, date: "2026-03-05T12:00:00Z", category: "Housing" }),
    makeTx({ accountId: acct.id, amount: -5000, date: "2026-03-10T12:00:00Z", category: "Food & Dining" }),
    makeTx({ accountId: acct.id, amount: -3000, date: "2026-03-15T12:00:00Z", category: "Transport" }),
    makeTx({ accountId: acct.id, amount: -500, date: "2026-03-20T12:00:00Z", category: "Subscriptions" }),
  ];

  const febTxs: Transaction[] = [
    makeTx({ accountId: acct.id, amount: 55000, date: "2026-02-01T12:00:00Z", category: "Salary" }),
    makeTx({ accountId: acct.id, amount: -14000, date: "2026-02-05T12:00:00Z", category: "Housing" }),
    makeTx({ accountId: acct.id, amount: -4000, date: "2026-02-10T12:00:00Z", category: "Food & Dining" }),
  ];

  const allTxs = [...marchTxs, ...febTxs];

  it("current month income/expenses are correct", () => {
    const r = computeAll(baseInput({ accounts: [acct], transactions: allTxs }));
    expect(r.currentMonthIncome).toBe(60000);
    expect(r.currentMonthExpenses).toBe(15000 + 5000 + 3000 + 500);
    expect(r.currentMonthExpenses).toBe(23500);
  });

  it("current month net is income - expenses", () => {
    const r = computeAll(baseInput({ accounts: [acct], transactions: allTxs }));
    expect(r.currentMonthNet).toBe(60000 - 23500);
    expect(r.currentMonthNet).toBe(36500);
  });

  it("last month values are correct", () => {
    const r = computeAll(baseInput({ accounts: [acct], transactions: allTxs }));
    expect(r.lastMonthIncome).toBe(55000);
    expect(r.lastMonthExpenses).toBe(14000 + 4000);
  });

  it("savings rate = (income - expenses) / income * 100", () => {
    const r = computeAll(baseInput({ accounts: [acct], transactions: allTxs }));
    const expected = ((60000 - 23500) / 60000) * 100;
    expect(r.savingsRate).toBeCloseTo(expected, 2);
  });

  it("daily average spend = expenses / days elapsed", () => {
    const r = computeAll(baseInput({ accounts: [acct], transactions: allTxs }));
    // March 23, so 23 days have passed
    expect(r.dailyAvgSpend).toBe(Math.round(23500 / 23));
  });

  it("category breakdown sums to total expenses", () => {
    const r = computeAll(baseInput({ accounts: [acct], transactions: allTxs }));
    const breakdownTotal = r.categoryBreakdown.reduce((s, c) => s + c.value, 0);
    expect(breakdownTotal).toBe(23500);
  });

  it("categories are sorted by value descending", () => {
    const r = computeAll(baseInput({ accounts: [acct], transactions: allTxs }));
    for (let i = 1; i < r.categoryBreakdown.length; i++) {
      expect(r.categoryBreakdown[i - 1].value).toBeGreaterThanOrEqual(r.categoryBreakdown[i].value);
    }
  });

  it("category percentages add up to ~100", () => {
    const r = computeAll(baseInput({ accounts: [acct], transactions: allTxs }));
    const totalPct = r.categoryBreakdown.reduce((s, c) => s + c.pct, 0);
    expect(totalPct).toBeGreaterThanOrEqual(98); // rounding tolerance
    expect(totalPct).toBeLessThanOrEqual(102);
  });
});

// ═══════════════════════════════════════════════
// 5. AVERAGE MONTHLY EXPENSES (distinct month count)
// ══════════════════════���════════════════════════
describe("Average monthly expenses (uses distinct month count)", () => {
  const acct = makeAccount({ name: "Main", type: "checking", balance: 0 });

  it("one month of data → divides by 1", () => {
    const txs = [
      makeTx({ accountId: acct.id, amount: -3000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    expect(r.avgMonthlyExpenses).toBe(3000);
  });

  it("three months of data → divides by 3", () => {
    const txs = [
      makeTx({ accountId: acct.id, amount: -3000, date: "2026-01-10T12:00:00Z", category: "Housing" }),
      makeTx({ accountId: acct.id, amount: -4000, date: "2026-02-10T12:00:00Z", category: "Housing" }),
      makeTx({ accountId: acct.id, amount: -5000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    expect(r.avgMonthlyExpenses).toBe((3000 + 4000 + 5000) / 3);
  });

  it("multiple transactions in same month count as 1 month", () => {
    const txs = [
      makeTx({ accountId: acct.id, amount: -1000, date: "2026-03-01T12:00:00Z", category: "Housing" }),
      makeTx({ accountId: acct.id, amount: -2000, date: "2026-03-15T12:00:00Z", category: "Food & Dining" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    expect(r.avgMonthlyExpenses).toBe(3000); // 1 month
  });
});

// ═══════════════════════════════════════════════
// 6. NET WORTH INCLUDES INVESTMENTS
// ═══════════════════════════════════════════════
describe("Net worth includes investments", () => {
  const acct = makeAccount({ name: "Bank", type: "checking", balance: 10000 });

  it("investment current value adds to net worth", () => {
    const inv = makeInvestment({ name: "AAPL", units: 10, buyPrice: 150, currentPrice: 200 });
    const r = computeAll(baseInput({ accounts: [acct], investments: [inv] }));
    expect(r.totalNetWorth).toBe(10000 + 10 * 200);
    expect(r.totalNetWorth).toBe(12000);
  });

  it("portfolio summary gain/loss is correct", () => {
    const inv = makeInvestment({ name: "AAPL", units: 10, buyPrice: 150, currentPrice: 200 });
    const r = computeAll(baseInput({ accounts: [acct], investments: [inv] }));
    expect(r.portfolioSummary.totalInvested).toBe(10 * 150);
    expect(r.portfolioSummary.totalCurrentValue).toBe(10 * 200);
    expect(r.portfolioSummary.totalGainLoss).toBe(500);
    expect(r.portfolioSummary.totalGainLossPct).toBeCloseTo(33.33, 1);
  });

  it("multiple asset classes create allocation breakdown", () => {
    const invs = [
      makeInvestment({ name: "AAPL", units: 10, buyPrice: 100, currentPrice: 150, assetClass: "Stocks" }),
      makeInvestment({ name: "Gold 24K", units: 5, buyPrice: 5000, currentPrice: 6000, assetClass: "Gold" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], investments: invs }));
    expect(r.portfolioSummary.allocationByClass).toHaveLength(2);
    const total = 10 * 150 + 5 * 6000;
    expect(r.totalNetWorth).toBe(10000 + total);
  });
});

// ═══════════════════════════════════════════════
// 7. FINANCIAL SCORE FORMULA
// ═══════════════════════════════════════════════
describe("Financial score", () => {
  it("high score: high savings rate, long runway, no debt, with investments", () => {
    const acct = makeAccount({ name: "Checking", type: "checking", balance: 50000 });
    const savingsAcct = makeAccount({ name: "Savings", type: "savings", balance: 80000 });
    const inv = makeInvestment({ name: "Index Fund", units: 100, buyPrice: 500, currentPrice: 600 });
    const txs = [
      makeTx({ accountId: acct.id, amount: 100000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: acct.id, amount: -10000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct, savingsAcct], transactions: txs, investments: [inv] }));
    // savings=20, emergency=20 (80k savings / 10k expenses = 8mo), debt=20, budget=20 (default), invest>0
    expect(r.financialScore).toBeGreaterThanOrEqual(85);
    expect(r.healthBreakdown.grade).toBe("A");
  });

  it("low score: no savings, high debt, low runway", () => {
    const checking = makeAccount({ name: "Checking", type: "checking", balance: 0 });
    const credit = makeAccount({ name: "CC", type: "credit", balance: -50000 });
    const txs = [
      makeTx({ accountId: checking.id, amount: 10000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: checking.id, amount: -9500, date: "2026-03-10T12:00:00Z", category: "Shopping" }),
    ];
    const r = computeAll(baseInput({ accounts: [checking, credit], transactions: txs }));
    // savings≈5, runway≈0, debt≈12, budget=20 (default), invest=0
    // Score ~37 with 5-factor model (higher than old 3-factor due to budget default)
    expect(r.financialScore).toBeLessThanOrEqual(40);
    expect(r.healthBreakdown.grade).toBe("D");
  });

  it("debt reduces score via debtRatio component", () => {
    const clean = makeAccount({ name: "Clean", type: "checking", balance: 10000 });
    const r1 = computeAll(baseInput({
      accounts: [clean],
      transactions: [
        makeTx({ accountId: clean.id, amount: 50000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
        makeTx({ accountId: clean.id, amount: -20000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
      ],
    }));

    const debt = makeAccount({ name: "Loan", type: "loan", balance: -30000 });
    const r2 = computeAll(baseInput({
      accounts: [clean, debt],
      transactions: [
        makeTx({ accountId: clean.id, amount: 50000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
        makeTx({ accountId: clean.id, amount: -20000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
      ],
    }));

    expect(r2.financialScore).toBeLessThan(r1.financialScore);
  });
});

// ═══════════════════════════════════════════════
// 8. RUNWAY MONTHS
// ═══════════════════════════════════════════════
describe("Runway months", () => {
  it("runway = net worth / avg monthly expenses", () => {
    const acct = makeAccount({ name: "Main", type: "checking", balance: 50000 });
    const txs = [
      makeTx({ accountId: acct.id, amount: -25000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    // NW = 50000 - 25000 = 25000, avgExpenses = 25000 (1 month)
    expect(r.runwayMonths).toBe(1);
  });

  it("more savings → longer runway", () => {
    const acct = makeAccount({ name: "Main", type: "checking", balance: 100000 });
    const txs = [
      makeTx({ accountId: acct.id, amount: -10000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    // NW = 90000, avgExpenses = 10000 → 9 months
    expect(r.runwayMonths).toBe(9);
  });

  it("negative net worth → 0 runway", () => {
    const acct = makeAccount({ name: "CC", type: "credit", balance: -5000 });
    const txs = [
      makeTx({ accountId: acct.id, amount: -1000, date: "2026-03-10T12:00:00Z", category: "Shopping" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    expect(r.runwayMonths).toBe(0);
  });
});

// ═══════════════════════════════════════════════
// 9. MONTHLY SNAPSHOTS
// ═══════════════════════════════════════════════
describe("Monthly snapshots", () => {
  const acct = makeAccount({ name: "Main", type: "checking", balance: 0 });

  it("minimum 6 snapshots even with no data", () => {
    const r = computeAll(baseInput());
    expect(r.monthlySnapshots.length).toBeGreaterThanOrEqual(6);
  });

  it("snapshots cover all months with transaction data", () => {
    const txs = [
      makeTx({ accountId: acct.id, amount: -1000, date: "2025-06-10T12:00:00Z", category: "Housing" }),
      makeTx({ accountId: acct.id, amount: -1000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    // June 2025 to March 2026 = 10 months
    expect(r.monthlySnapshots.length).toBeGreaterThanOrEqual(10);
  });

  it("each snapshot has correct income and expenses for its month", () => {
    const txs = [
      makeTx({ accountId: acct.id, amount: 50000, date: "2026-02-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: acct.id, amount: -12000, date: "2026-02-10T12:00:00Z", category: "Housing" }),
      makeTx({ accountId: acct.id, amount: 55000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: acct.id, amount: -15000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));

    const febSnap = r.monthlySnapshots.find(s => s.month === "2026-02");
    expect(febSnap).toBeDefined();
    expect(febSnap!.income).toBe(50000);
    expect(febSnap!.expenses).toBe(12000);
    expect(febSnap!.net).toBe(38000);

    const marSnap = r.monthlySnapshots.find(s => s.month === "2026-03");
    expect(marSnap).toBeDefined();
    expect(marSnap!.income).toBe(55000);
    expect(marSnap!.expenses).toBe(15000);
    expect(marSnap!.net).toBe(40000);
  });

  it("month labels include year to prevent duplicates", () => {
    const r = computeAll(baseInput());
    for (const s of r.monthlySnapshots) {
      // Should contain 2-digit year like "Jan 26"
      expect(s.label).toMatch(/\d{2}$/);
    }
  });
});

// ═══════════════════════════════════════════════
// 10. FORECAST — SALARY PREDICTION
// ═══════════════════════════════════════════════
describe("Forecast — salary prediction", () => {
  const acct = makeAccount({ name: "Main", type: "checking", balance: 10000 });

  it("credits expected salary on salary day when not yet logged", () => {
    const r = computeAll(baseInput({
      accounts: [acct],
      salarySettings: { enabled: true, amount: 50000, dayOfMonth: 25 },
    }));
    // March 25 is within the 30-day forecast from March 23
    const salaryDay = r.forecast.days.find(d => d.isSalaryDay);
    expect(salaryDay).toBeDefined();
    expect(salaryDay!.events).toContain("Salary");
    // Balance should jump by 50000 on salary day
    const dayBefore = r.forecast.days.find(d => d.date === salaryDay!.date);
    expect(dayBefore!.balance).toBeGreaterThan(10000);
  });

  it("does NOT credit salary when already logged this month", () => {
    const salaryTx = makeTx({
      accountId: acct.id,
      amount: 50000,
      date: "2026-03-01T12:00:00Z",
      category: "Salary",
    });
    const r = computeAll(baseInput({
      accounts: [acct],
      transactions: [salaryTx],
      salarySettings: { enabled: true, amount: 50000, dayOfMonth: 25 },
    }));

    expect(r.hasLoggedIncomeThisMonth).toBe(true);
    // No salary day should be marked in current month
    const currentMonthSalaryDays = r.forecast.days.filter(d =>
      d.isSalaryDay && new Date(d.date).getMonth() === 2 // March = 2
    );
    expect(currentMonthSalaryDays).toHaveLength(0);
  });

  it("auto-detects salary day from historical Salary txns", () => {
    const txs = [
      makeTx({ accountId: acct.id, amount: 50000, date: "2025-12-15T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: acct.id, amount: 50000, date: "2026-01-15T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: acct.id, amount: 50000, date: "2026-02-15T12:00:00Z", category: "Salary" }),
    ];
    const r = computeAll(baseInput({
      accounts: [acct],
      transactions: txs,
      salarySettings: { enabled: false, amount: 0, dayOfMonth: 1 },
    }));

    expect(r.salaryDay).toBe(15);
  });
});

// ═══════════════════════════════════════════════
// 11. FORECAST — RECURRING BILLS
// ═══════════════════════════════════════════════
describe("Forecast — recurring bills", () => {
  const acct = makeAccount({ name: "Main", type: "checking", balance: 50000 });

  it("deducts recurring template amounts on their day", () => {
    const tmpl = makeTemplate({
      description: "Netflix",
      amount: 500,
      accountId: acct.id,
      dayOfMonth: 28,
    });
    const r = computeAll(baseInput({
      accounts: [acct],
      recurringTemplates: [tmpl],
    }));

    // March 28 is within 30 days of March 23
    const billDay = r.forecast.days.find(d => d.events.includes("Netflix"));
    expect(billDay).toBeDefined();
  });

  it("does NOT double-count for current month days with auto-generated txns", () => {
    const tmpl = makeTemplate({
      description: "Rent",
      amount: 15000,
      accountId: acct.id,
      dayOfMonth: 5,
    });
    // Simulate auto-generated transaction for day 5 this month
    const autoGenTx = makeTx({
      accountId: acct.id,
      amount: -15000,
      date: "2026-03-05T12:00:00Z",
      category: "Subscriptions",
      isRecurring: true,
    });
    const r = computeAll(baseInput({
      accounts: [acct],
      transactions: [autoGenTx],
      recurringTemplates: [tmpl],
    }));

    // Day 5 already passed and has auto-gen txn, so forecast should NOT deduct again
    const marchFifthEvents = r.forecast.days
      .filter(d => new Date(d.date).getDate() === 5 && new Date(d.date).getMonth() === 2)
      .flatMap(d => d.events);

    expect(marchFifthEvents).not.toContain("Rent");
  });
});

// ═══════════════════════════════════════════════
// 12. FORECAST — 30-DAY INTEGRITY
// ═══════════════════════════════════════════════
describe("Forecast integrity", () => {
  const acct = makeAccount({ name: "Main", type: "checking", balance: 20000 });

  it("forecast has exactly 30 days", () => {
    const r = computeAll(baseInput({ accounts: [acct] }));
    expect(r.forecast.days).toHaveLength(30);
  });

  it("first day is today and starts at net worth", () => {
    const r = computeAll(baseInput({ accounts: [acct] }));
    expect(r.forecast.days[0].isToday).toBe(true);
    expect(r.forecast.days[0].balance).toBe(20000);
  });

  it("lowest balance is tracked correctly", () => {
    const r = computeAll(baseInput({ accounts: [acct] }));
    const allBalances = r.forecast.days.map(d => d.balance);
    const minBalance = Math.min(...allBalances);
    expect(r.forecast.lowestBalance).toBe(minBalance);
  });

  it("exactly one day is marked as isLowPoint", () => {
    const r = computeAll(baseInput({ accounts: [acct] }));
    const lowPoints = r.forecast.days.filter(d => d.isLowPoint);
    expect(lowPoints).toHaveLength(1);
  });

  it("end-of-month balance is within forecast range", () => {
    const r = computeAll(baseInput({ accounts: [acct] }));
    // March 23 → March 31 = 8 days away, forecast covers 30 days
    const allBalances = r.forecast.days.map(d => d.balance);
    expect(r.forecast.endOfMonthBalance).toBeGreaterThanOrEqual(Math.min(...allBalances));
    expect(r.forecast.endOfMonthBalance).toBeLessThanOrEqual(Math.max(...allBalances));
  });

  it("buffer status reflects lowest balance vs threshold", () => {
    // With 20000 balance and minimal expenses, should be healthy
    const r = computeAll(baseInput({ accounts: [acct] }));
    expect(["healthy", "tight", "risky"]).toContain(r.forecast.bufferStatus);
  });
});

// ═══════════════════════════════════════════════
// 13. RECURRING TEMPLATE COUNTING
// ═══════════════════════════════════════════════
describe("Recurring template tracking", () => {
  const acct = makeAccount({ name: "Main", type: "checking", balance: 0 });

  it("recurring total is sum of this month's recurring expense txns", () => {
    const txs = [
      makeTx({ accountId: acct.id, amount: -500, date: "2026-03-05T12:00:00Z", category: "Subscriptions", isRecurring: true }),
      makeTx({ accountId: acct.id, amount: -15000, date: "2026-03-01T12:00:00Z", category: "Housing", isRecurring: true }),
      makeTx({ accountId: acct.id, amount: -3000, date: "2026-03-10T12:00:00Z", category: "Food & Dining", isRecurring: false }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    expect(r.recurringTotal).toBe(500 + 15000);
    expect(r.recurringCount).toBe(2);
  });
});

// ═══════════════════════════════════════════════
// 14. MULTI-MONTH REALISTIC USER JOURNEY
// ═══════════════════════════════════════════════
describe("Realistic user journey — 3 months of usage", () => {
  const checking = makeAccount({ name: "Checking", type: "checking", balance: 10000 }); // opening
  const savings = makeAccount({ name: "Savings", type: "savings", balance: 50000 });
  const credit = makeAccount({ name: "Amex", type: "credit", balance: -5000 }); // opening debt

  // January
  const janTxs: Transaction[] = [
    makeTx({ accountId: checking.id, amount: 80000, date: "2026-01-01T12:00:00Z", category: "Salary" }),
    makeTx({ accountId: checking.id, amount: -25000, date: "2026-01-05T12:00:00Z", category: "Housing" }),
    makeTx({ accountId: checking.id, amount: -8000, date: "2026-01-10T12:00:00Z", category: "Food & Dining" }),
    makeTx({ accountId: checking.id, amount: -3000, date: "2026-01-15T12:00:00Z", category: "Transport" }),
    makeTx({ accountId: credit.id, amount: -5000, date: "2026-01-20T12:00:00Z", category: "Shopping" }),
    makeTx({ accountId: credit.id, amount: 5000, date: "2026-01-25T12:00:00Z", category: "Transfer" }), // CC payment
    makeTx({ accountId: checking.id, amount: -5000, date: "2026-01-25T12:00:00Z", category: "Transfer" }),
  ];

  // February
  const febTxs: Transaction[] = [
    makeTx({ accountId: checking.id, amount: 80000, date: "2026-02-01T12:00:00Z", category: "Salary" }),
    makeTx({ accountId: checking.id, amount: -25000, date: "2026-02-05T12:00:00Z", category: "Housing" }),
    makeTx({ accountId: checking.id, amount: -7500, date: "2026-02-10T12:00:00Z", category: "Food & Dining" }),
    makeTx({ accountId: checking.id, amount: -4000, date: "2026-02-15T12:00:00Z", category: "Transport" }),
    makeTx({ accountId: savings.id, amount: -20000, date: "2026-02-20T12:00:00Z", category: "Transfer" }),
    makeTx({ accountId: checking.id, amount: 20000, date: "2026-02-20T12:00:00Z", category: "Transfer" }),
  ];

  // March (current month, partial — up to Mar 23)
  const marTxs: Transaction[] = [
    makeTx({ accountId: checking.id, amount: 80000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
    makeTx({ accountId: checking.id, amount: -25000, date: "2026-03-05T12:00:00Z", category: "Housing" }),
    makeTx({ accountId: checking.id, amount: -6000, date: "2026-03-10T12:00:00Z", category: "Food & Dining" }),
    makeTx({ accountId: checking.id, amount: -2500, date: "2026-03-18T12:00:00Z", category: "Subscriptions", isRecurring: true }),
  ];

  const allTxs = [...janTxs, ...febTxs, ...marTxs];

  const investments: InvestmentHolding[] = [
    makeInvestment({ name: "Index Fund", units: 100, buyPrice: 500, currentPrice: 550, assetClass: "Mutual Funds", monthlyContribution: 5000 }),
  ];

  const input = baseInput({
    accounts: [checking, savings, credit],
    transactions: allTxs,
    investments,
  });

  const result = computeAll(input);

  it("computed balances reflect all transactions", () => {
    // Checking opening: 10000
    // + Jan: +80000 -25000 -8000 -3000 -5000 = +39000 → 49000
    // + Feb: +80000 -25000 -7500 -4000 +20000 = +63500 → 112500
    // + Mar: +80000 -25000 -6000 -2500 = +46500 → 159000
    const checkingBal = result.computedAccounts.find(a => a.name === "Checking")!.balance;
    const expectedChecking = 10000 + 80000 - 25000 - 8000 - 3000 - 5000 + 80000 - 25000 - 7500 - 4000 + 20000 + 80000 - 25000 - 6000 - 2500;
    expect(checkingBal).toBe(expectedChecking);
  });

  it("credit card balance reflects usage and payments", () => {
    // Credit opening: -5000
    // + Jan: -5000 (shopping) +5000 (CC payment) = 0
    const ccBal = result.computedAccounts.find(a => a.name === "Amex")!.balance;
    expect(ccBal).toBe(-5000 + (-5000) + 5000); // = -5000
  });

  it("savings account reflects the transfer out", () => {
    // Savings opening: 50000
    // - Feb transfer: -20000
    const savBal = result.computedAccounts.find(a => a.name === "Savings")!.balance;
    expect(savBal).toBe(50000 - 20000);
  });

  it("total net worth = sum of all computed balances + investments", () => {
    const accountSum = result.computedAccounts.reduce((s, a) => s + a.balance, 0);
    const investmentValue = 100 * 550;
    expect(result.totalNetWorth).toBe(accountSum + investmentValue);
  });

  it("current month income excludes transfers", () => {
    expect(result.currentMonthIncome).toBe(80000); // Only salary
  });

  it("current month expenses exclude transfers", () => {
    expect(result.currentMonthExpenses).toBe(25000 + 6000 + 2500);
  });

  it("average monthly expenses spans 3 distinct months", () => {
    // Jan expenses: 25000 + 8000 + 3000 + 5000 = 41000
    // Feb expenses: 25000 + 7500 + 4000 = 36500
    // Mar expenses: 25000 + 6000 + 2500 = 33500
    // Total: 111000 / 3 = 37000
    const janExp = 25000 + 8000 + 3000 + 5000;
    const febExp = 25000 + 7500 + 4000;
    const marExp = 25000 + 6000 + 2500;
    expect(result.avgMonthlyExpenses).toBe((janExp + febExp + marExp) / 3);
  });

  it("average monthly income spans 3 distinct months", () => {
    // 3 salary transactions of 80000 each across 3 months
    expect(result.avgMonthlyIncome).toBe(80000);
  });

  it("financial score is reasonable for this profile", () => {
    expect(result.financialScore).toBeGreaterThan(50);
    expect(result.financialScore).toBeLessThanOrEqual(100);
  });

  it("forecast starts at spendable balance (salary account)", () => {
    expect(result.forecast.days[0].balance).toBe(result.spendableBalance);
  });

  it("salary has been logged this month", () => {
    expect(result.hasLoggedIncomeThisMonth).toBe(true);
  });

  it("forecast accounts for SIP outflow on 1st of future month", () => {
    // SIP happens on dom===1 (local time). Check any forecast day contains the event.
    const sipDay = result.forecast.days.find(d => d.events.includes("Investments (SIP)"));
    expect(sipDay).toBeDefined();
  });
});

// ═══════════════════════════════════════════════
// 15. EDGE CASES
// ═══════════════════════════════════════════════
describe("Edge cases", () => {
  it("0 balance account", () => {
    const acct = makeAccount({ name: "Empty", type: "checking", balance: 0 });
    const r = computeAll(baseInput({ accounts: [acct] }));
    expect(r.totalNetWorth).toBe(0);
    expect(r.computedAccounts[0].balance).toBe(0);
  });

  it("very large numbers don't cause overflow", () => {
    const acct = makeAccount({ name: "Rich", type: "checking", balance: 999999999 });
    const r = computeAll(baseInput({ accounts: [acct] }));
    expect(r.totalNetWorth).toBe(999999999);
    expect(Number.isFinite(r.totalNetWorth)).toBe(true);
  });

  it("fractional amounts are preserved", () => {
    const acct = makeAccount({ name: "Main", type: "checking", balance: 100.50 });
    const tx = makeTx({ accountId: acct.id, amount: -33.33, date: "2026-03-10T12:00:00Z", category: "Other" });
    const r = computeAll(baseInput({ accounts: [acct], transactions: [tx] }));
    expect(r.computedAccounts[0].balance).toBeCloseTo(67.17, 2);
  });

  it("all-negative balances (deep debt)", () => {
    const acct = makeAccount({ name: "CC", type: "credit", balance: -100000 });
    const r = computeAll(baseInput({ accounts: [acct] }));
    expect(r.totalNetWorth).toBe(-100000);
    expect(r.runwayMonths).toBe(0); // negative NW → 0 runway
  });

  it("investment with 0 current price is allowed", () => {
    const acct = makeAccount({ name: "Main", type: "checking", balance: 10000 });
    const inv = makeInvestment({ name: "Worthless", units: 100, buyPrice: 50, currentPrice: 0 });
    const r = computeAll(baseInput({ accounts: [acct], investments: [inv] }));
    expect(r.totalNetWorth).toBe(10000); // investment adds 0
    expect(r.portfolioSummary.totalGainLoss).toBe(-5000);
  });

  it("no alerts → 0 unread count", () => {
    const r = computeAll(baseInput({ alerts: [] }));
    expect(r.unreadAlertCount).toBe(0);
  });

  it("mixed read/unread alerts counted correctly", () => {
    const r = computeAll(baseInput({
      alerts: [
        { id: "a1", read: false },
        { id: "a2", read: true },
        { id: "a3", read: false },
      ],
    }));
    expect(r.unreadAlertCount).toBe(2);
  });
});

// ═══════════════════════════════════════════════
// 16. WHAT-IF SIMULATION (same logic as simulator page)
// ═══════════════════════════════════════════════
describe("What-If simulation logic", () => {
  const acct = makeAccount({ name: "Main", type: "checking", balance: 50000 });
  const txs = [
    makeTx({ accountId: acct.id, amount: 80000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
    makeTx({ accountId: acct.id, amount: -30000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
  ];

  it("adding an expense reduces net and score", () => {
    const base = computeAll(baseInput({ accounts: [acct], transactions: txs }));

    // Simulate: add ₹20000 monthly expense (like new EMI)
    const extraExpenseTx = makeTx({ accountId: acct.id, amount: -20000, date: "2026-03-15T12:00:00Z", category: "Transport" });
    const after = computeAll(baseInput({ accounts: [acct], transactions: [...txs, extraExpenseTx] }));

    expect(after.currentMonthNet).toBeLessThan(base.currentMonthNet);
    expect(after.savingsRate).toBeLessThan(base.savingsRate);
    // Score should decrease due to lower savings rate
    expect(after.financialScore).toBeLessThanOrEqual(base.financialScore);
  });

  it("increasing income improves all metrics", () => {
    const base = computeAll(baseInput({ accounts: [acct], transactions: txs }));

    const raiseTx = makeTx({ accountId: acct.id, amount: 20000, date: "2026-03-15T12:00:00Z", category: "Freelance" });
    const after = computeAll(baseInput({ accounts: [acct], transactions: [...txs, raiseTx] }));

    expect(after.currentMonthIncome).toBeGreaterThan(base.currentMonthIncome);
    expect(after.currentMonthNet).toBeGreaterThan(base.currentMonthNet);
    expect(after.savingsRate).toBeGreaterThan(base.savingsRate);
  });

  it("one-time large expense reduces net worth and runway", () => {
    const base = computeAll(baseInput({ accounts: [acct], transactions: txs }));

    const bigSpend = makeTx({ accountId: acct.id, amount: -50000, date: "2026-03-20T12:00:00Z", category: "Shopping" });
    const after = computeAll(baseInput({ accounts: [acct], transactions: [...txs, bigSpend] }));

    expect(after.totalNetWorth).toBeLessThan(base.totalNetWorth);
    expect(after.runwayMonths).toBeLessThan(base.runwayMonths);
  });
});

// ═══════════════════════════════════════════════
// 17. FIRST-TIME USER — EMPTY STATE DEEP DIVE
//     Verifies what a brand-new user sees with ZERO data
// ═══════════════════════════════════════════════
describe("First-time user — empty state deep dive", () => {
  const empty = computeAll(baseInput());

  // ── Balances & Net Worth ──
  it("all account-derived values are 0 or empty", () => {
    expect(empty.computedAccounts).toHaveLength(0);
    expect(empty.totalNetWorth).toBe(0);
  });

  it("portfolio is empty", () => {
    expect(empty.portfolioSummary.totalInvested).toBe(0);
    expect(empty.portfolioSummary.totalCurrentValue).toBe(0);
    expect(empty.portfolioSummary.totalGainLoss).toBe(0);
    expect(empty.portfolioSummary.totalGainLossPct).toBe(0);
    expect(empty.portfolioSummary.allocationByClass).toHaveLength(0);
  });

  // ── Income / Expenses ──
  it("all income and expense fields are 0", () => {
    expect(empty.currentMonthIncome).toBe(0);
    expect(empty.currentMonthExpenses).toBe(0);
    expect(empty.currentMonthNet).toBe(0);
    expect(empty.lastMonthIncome).toBe(0);
    expect(empty.lastMonthExpenses).toBe(0);
    expect(empty.dailyAvgSpend).toBe(0);
    expect(empty.lastMonthDailyAvgSpend).toBe(0);
  });

  it("savings rate is 0 (no income to divide by)", () => {
    expect(empty.savingsRate).toBe(0);
    expect(empty.lastMonthSavingsRate).toBe(0);
  });

  it("category breakdown is empty", () => {
    expect(empty.categoryBreakdown).toHaveLength(0);
  });

  it("current month transactions list is empty", () => {
    expect(empty.currentMonthTransactions).toHaveLength(0);
  });

  it("recurring total and count are 0", () => {
    expect(empty.recurringTotal).toBe(0);
    expect(empty.recurringCount).toBe(0);
  });

  // ── Forecast ──
  it("forecast starts at 0 balance and has 30 days", () => {
    expect(empty.forecast.days).toHaveLength(30);
    expect(empty.forecast.days[0].balance).toBe(0);
    expect(empty.forecast.days[0].isToday).toBe(true);
  });

  it("forecast lowest balance is 0 or below (discretionary deduction)", () => {
    // With avgMonthlyExpenses=1 and no templates, dailyDiscretionary ≈ 1/30 ≈ 0.03
    // So balance drifts slightly negative from day 1 deductions
    expect(empty.forecast.lowestBalance).toBeLessThanOrEqual(0);
  });

  it("forecast end-of-month balance is 0 or slightly below", () => {
    expect(empty.forecast.endOfMonthBalance).toBeLessThanOrEqual(0);
  });

  it("buffer threshold equals avgMonthlyExpenses * 0.25 = 0.25", () => {
    // avgMonthlyExpenses defaults to 1 when no txns
    expect(empty.avgMonthlyExpenses).toBe(1);
    // BUFFER_THRESHOLD = 1 * 0.25 = 0.25
    // With balance 0 < 0.25, status is "risky"
    expect(empty.forecast.bufferStatus).toBe("risky");
  });

  it("risk window covers all 30 days when balance is 0", () => {
    // All days from balance=0 are below threshold=0.25
    expect(empty.forecast.riskWindowLabel).not.toBe("None");
    expect(empty.forecast.daysUntilRisk).toBe(0);
  });

  // ── Salary / Income detection ──
  it("no salary detected", () => {
    expect(empty.hasLoggedIncomeThisMonth).toBe(false);
    expect(empty.expectedMonthlyIncome).toBe(0);
    expect(empty.salaryDay).toBe(1); // default
  });

  // ── Average monthly expenses defaults ──
  it("avgMonthlyExpenses defaults to 1 (not 0) to prevent division by zero", () => {
    expect(empty.avgMonthlyExpenses).toBe(1);
  });

  it("runway months is 0", () => {
    expect(empty.runwayMonths).toBe(0);
  });

  // ── Financial score for empty user ──
  it("financial score = 40 (debt=20 + budget=20 default, rest 0)", () => {
    // savings=0, runway=0, debt=20 (no debt), budget=20 (no budgets), invest=0
    expect(empty.financialScore).toBe(40);
    expect(empty.healthBreakdown.grade).toBe("C");
  });

  // ── Snapshots ──
  it("all 6 snapshots have 0 income and 0 expenses", () => {
    expect(empty.monthlySnapshots.length).toBeGreaterThanOrEqual(6);
    for (const snap of empty.monthlySnapshots) {
      expect(snap.income).toBe(0);
      expect(snap.expenses).toBe(0);
      expect(snap.net).toBe(0);
    }
  });
});

// ═══════════════════════════════════════════════
// 18. POST-ONBOARDING — SINGLE ACCOUNT, NO INCOME
//     User adds 1 checking account with ₹100,000 balance, skips income/expenses
// ═══════════════════════════════════════════════
describe("Post-onboarding — single account, no income", () => {
  const checking = makeAccount({ name: "Main Checking", type: "checking", balance: 100000 });
  const result = computeAll(baseInput({ accounts: [checking] }));

  it("net worth equals account balance", () => {
    expect(result.totalNetWorth).toBe(100000);
  });

  it("all income/expenses are still 0 (no transactions yet)", () => {
    expect(result.currentMonthIncome).toBe(0);
    expect(result.currentMonthExpenses).toBe(0);
    expect(result.currentMonthNet).toBe(0);
  });

  it("forecast starts at 100,000", () => {
    expect(result.forecast.days[0].balance).toBe(100000);
  });

  it("buffer status is healthy (100k >> threshold)", () => {
    expect(result.forecast.bufferStatus).toBe("healthy");
  });

  it("risk window is None (balance well above threshold)", () => {
    expect(result.forecast.riskWindowLabel).toBe("None");
    expect(result.forecast.daysUntilRisk).toBe(31); // no risk found
  });

  it("lowest balance is close to starting balance", () => {
    // Only tiny discretionary deductions (avgMonthlyExpenses=1)
    expect(result.forecast.lowestBalance).toBeGreaterThan(99000);
  });

  it("end of month balance is close to starting balance", () => {
    expect(result.forecast.endOfMonthBalance).toBeGreaterThan(99000);
  });

  it("financial score improves vs empty (checking fallback for emergency fund)", () => {
    const emptyResult = computeAll(baseInput());
    // With 100k in checking and no savings accounts, emergency fund falls back to checking balance
    // 100k / 1 (avgMonthlyExpenses) = 100000 months → emergency fund = 20/20
    expect(result.financialScore).toBeGreaterThan(emptyResult.financialScore);
  });

  it("runway is very high (100k / 1 = 100000 months, capped)", () => {
    // avgMonthlyExpenses = 1, totalNetWorth = 100000
    // runway = 100000 / 1 = 100000, but may be capped by rounding
    expect(result.runwayMonths).toBeGreaterThan(1000);
  });
});

// ═══════════════════════════════════════════════
// 19. POST-ONBOARDING — ACCOUNT + INCOME ONLY
//     User adds checking ₹50,000 + salary ₹80,000 on day 1, no expenses
// ═══════════════════════════════════════════════
describe("Post-onboarding — account + income, no expenses", () => {
  const checking = makeAccount({ name: "Checking", type: "checking", balance: 50000 });
  const result = computeAll(baseInput({
    accounts: [checking],
    salarySettings: { enabled: true, amount: 80000, dayOfMonth: 1 },
  }));

  it("net worth is just account balance (salary not yet credited as txn)", () => {
    expect(result.totalNetWorth).toBe(50000);
  });

  it("expected monthly income is 80000 from salary settings", () => {
    expect(result.expectedMonthlyIncome).toBe(80000);
  });

  it("forecast still starts at 50000", () => {
    expect(result.forecast.days[0].balance).toBe(50000);
  });

  it("buffer status is healthy", () => {
    expect(result.forecast.bufferStatus).toBe("healthy");
  });

  it("savings rate is 0 (no actual income transactions)", () => {
    expect(result.savingsRate).toBe(0);
  });
});

// ═══════════════════════════════════════════════
// 20. POST-ONBOARDING — FULL SETUP (account + income + expenses)
//     Simulates exactly what happens after the onboarding wizard completes
// ═══════════════════════════════════════════════
describe("Post-onboarding — full setup with recurring templates", () => {
  const checking = makeAccount({ name: "Main Checking", type: "checking", balance: 100000 });

  const templates: RecurringTemplate[] = [
    makeTemplate({ description: "Salary", amount: 80000, accountId: checking.id, dayOfMonth: 1, category: "Salary" }),
    makeTemplate({ description: "Rent", amount: -25000, accountId: checking.id, dayOfMonth: 1, category: "Housing" }),
    makeTemplate({ description: "Electricity", amount: -3000, accountId: checking.id, dayOfMonth: 5, category: "Utilities" }),
    makeTemplate({ description: "Internet", amount: -1500, accountId: checking.id, dayOfMonth: 10, category: "Utilities" }),
    makeTemplate({ description: "Streaming", amount: -500, accountId: checking.id, dayOfMonth: 15, category: "Subscriptions" }),
    makeTemplate({ description: "Groceries", amount: -8000, accountId: checking.id, dayOfMonth: 7, category: "Food & Dining" }),
  ];

  // Simulate auto-generated transactions from templates for current month
  // (same as generateFromTemplates would create)
  const today = new Date(2026, 2, 23);
  const autoGenTxs: Transaction[] = [];

  for (const tmpl of templates) {
    if (tmpl.dayOfMonth <= today.getDate()) {
      // Template day has passed this month, so transaction was generated
      const txDate = new Date(2026, 2, tmpl.dayOfMonth, 12, 0, 0);
      autoGenTxs.push(makeTx({
        accountId: checking.id,
        amount: tmpl.amount < 0 ? tmpl.amount : Math.abs(tmpl.amount),
        date: txDate.toISOString(),
        category: tmpl.category as any,
        description: tmpl.description,
        isRecurring: true,
      }));
    }
  }

  const result = computeAll(baseInput({
    accounts: [checking],
    transactions: autoGenTxs,
    recurringTemplates: templates,
  }));

  // ── Balance checks ──
  it("computed balance reflects opening + all auto-generated txns", () => {
    const txnSum = autoGenTxs.reduce((s, t) => s + t.amount, 0);
    expect(result.computedAccounts[0].balance).toBe(100000 + txnSum);
  });

  it("net worth matches computed balance (single account, no investments)", () => {
    expect(result.totalNetWorth).toBe(result.computedAccounts[0].balance);
  });

  // ── Income / Expenses ──
  it("current month income includes auto-generated salary", () => {
    // Salary on day 1 (80000) — day 1 <= 23, so it was generated
    expect(result.currentMonthIncome).toBe(80000);
  });

  it("current month expenses are sum of auto-generated expense txns", () => {
    // Rent day 1: 25000, Electricity day 5: 3000, Groceries day 7: 8000,
    // Internet day 10: 1500, Streaming day 15: 500
    // All have day <= 23
    expect(result.currentMonthExpenses).toBe(25000 + 3000 + 8000 + 1500 + 500);
    expect(result.currentMonthExpenses).toBe(38000);
  });

  it("current month net = income - expenses", () => {
    expect(result.currentMonthNet).toBe(80000 - 38000);
    expect(result.currentMonthNet).toBe(42000);
  });

  it("savings rate is correct", () => {
    const expected = ((80000 - 38000) / 80000) * 100;
    expect(result.savingsRate).toBeCloseTo(expected, 2);
  });

  // ── Forecast ──
  it("forecast starts at correct balance", () => {
    const expectedBalance = 100000 + 80000 - 25000 - 3000 - 8000 - 1500 - 500;
    expect(result.forecast.days[0].balance).toBe(expectedBalance);
    expect(result.forecast.days[0].balance).toBe(142000);
  });

  it("forecast buffer status is healthy (high balance)", () => {
    expect(result.forecast.bufferStatus).toBe("healthy");
  });

  it("forecast has no risk window", () => {
    expect(result.forecast.riskWindowLabel).toBe("None");
  });

  it("salary is already logged this month", () => {
    expect(result.hasLoggedIncomeThisMonth).toBe(true);
  });

  it("forecast does NOT double-credit salary for days already auto-generated", () => {
    // Day 1 already had salary auto-generated, so forecast should NOT add salary again
    const currentMonthDay1 = result.forecast.days.filter(
      d => new Date(d.date).getDate() === 1 && new Date(d.date).getMonth() === 2
    );
    for (const day of currentMonthDay1) {
      expect(day.isSalaryDay).toBe(false);
    }
  });

  it("forecast does NOT double-deduct bills for days already auto-generated", () => {
    // Day 5 (Electricity) already auto-generated, so forecast should skip
    const day5Events = result.forecast.days
      .filter(d => new Date(d.date).getDate() === 5 && new Date(d.date).getMonth() === 2)
      .flatMap(d => d.events);
    expect(day5Events).not.toContain("Electricity");
  });

  // ── Category breakdown ──
  it("category breakdown has correct entries", () => {
    expect(result.categoryBreakdown.length).toBeGreaterThan(0);
    const cats = result.categoryBreakdown.map(c => c.name);
    expect(cats).toContain("Housing");
    expect(cats).toContain("Utilities");
    expect(cats).toContain("Subscriptions");
    expect(cats).toContain("Food & Dining");
  });

  it("category breakdown sums to total expenses", () => {
    const total = result.categoryBreakdown.reduce((s, c) => s + c.value, 0);
    expect(total).toBe(38000);
  });

  it("Housing is the largest category", () => {
    expect(result.categoryBreakdown[0].name).toBe("Housing");
    expect(result.categoryBreakdown[0].value).toBe(25000);
  });

  // ── Recurring tracking ──
  it("recurring total counts this month's recurring expenses", () => {
    // All expense txns are isRecurring: true
    expect(result.recurringTotal).toBe(38000);
    expect(result.recurringCount).toBe(5); // 5 expense templates generated txns
  });

  // ── Monthly snapshots ──
  it("current month snapshot has correct values", () => {
    const marSnap = result.monthlySnapshots.find(s => s.month === "2026-03");
    expect(marSnap).toBeDefined();
    expect(marSnap!.income).toBe(80000);
    expect(marSnap!.expenses).toBe(38000);
    expect(marSnap!.net).toBe(42000);
  });

  // ── Financial health ──
  it("financial score is good (high savings rate, good runway)", () => {
    expect(result.financialScore).toBeGreaterThan(50);
  });

  it("runway months is reasonable", () => {
    // net worth = 142000, avgMonthlyExpenses = 38000
    // runway = 142000 / 38000 ≈ 3.7
    expect(result.runwayMonths).toBeGreaterThan(3);
    expect(result.runwayMonths).toBeLessThan(5);
  });
});

// ═══════════════════════════════════════════════
// 21. POST-ONBOARDING — MULTIPLE ACCOUNTS
//     Checking + Savings + Credit Card
// ═══════════════════════════════════════════════
describe("Post-onboarding — multiple accounts", () => {
  const checking = makeAccount({ name: "Checking", type: "checking", balance: 50000 });
  const savings = makeAccount({ name: "Savings", type: "savings", balance: 200000 });
  const credit = makeAccount({ name: "Credit Card", type: "credit", balance: -15000 });

  const result = computeAll(baseInput({
    accounts: [checking, savings, credit],
  }));

  it("net worth = sum of all balances", () => {
    expect(result.totalNetWorth).toBe(50000 + 200000 - 15000);
    expect(result.totalNetWorth).toBe(235000);
  });

  it("computed accounts preserve each type correctly", () => {
    expect(result.computedAccounts).toHaveLength(3);
    const cc = result.computedAccounts.find(a => a.type === "credit")!;
    expect(cc.balance).toBe(-15000);
  });

  it("credit card debt affects financial score (debtRatio)", () => {
    const noCreditResult = computeAll(baseInput({
      accounts: [checking, savings],
    }));
    expect(result.financialScore).toBeLessThanOrEqual(noCreditResult.financialScore);
  });

  it("forecast starts at spendable balance (salary account)", () => {
    expect(result.forecast.days[0].balance).toBe(50000);
  });

  it("buffer status is healthy (large balance)", () => {
    expect(result.forecast.bufferStatus).toBe("healthy");
  });
});

// ═══════════════════════════════════════════════
// 21b. SPENDABLE BALANCE FALLBACK
//      No salary account → falls back to savings → then liquidBalance
// ═══════════════════════════════════════════════
describe("Spendable balance fallback", () => {
  it("falls back to savings when no checking account exists", () => {
    const savings = makeAccount({ name: "Savings", type: "savings", balance: 80000 });
    const credit = makeAccount({ name: "CC", type: "credit", balance: -10000 });
    const r = computeAll(baseInput({ accounts: [savings, credit] }));
    // spendableBalance = savings balance
    expect(r.spendableBalance).toBe(80000);
    expect(r.forecast.days[0].balance).toBe(80000);
  });

  it("falls back to liquidBalance when no checking or savings exists", () => {
    const cash = makeAccount({ name: "Cash", type: "cash", balance: 5000 });
    const r = computeAll(baseInput({ accounts: [cash] }));
    // spendableBalance = liquidBalance (sum of non-loan accounts)
    expect(r.spendableBalance).toBe(5000);
    expect(r.spendableBalance).toBe(r.liquidBalance);
    expect(r.forecast.days[0].balance).toBe(5000);
  });

  it("prefers checking over savings when both exist", () => {
    const checking = makeAccount({ name: "Salary", type: "checking", balance: 30000 });
    const savings = makeAccount({ name: "Savings", type: "savings", balance: 200000 });
    const r = computeAll(baseInput({ accounts: [checking, savings] }));
    expect(r.spendableBalance).toBe(30000);
    expect(r.forecast.days[0].balance).toBe(30000);
  });
});

// ═══════════════════════════════════════════════
// 22. POST-ONBOARDING — LOW BALANCE TRIGGERS RISK
//     User sets up with very small balance + large recurring expenses
// ═══════════════════════════════════════════════
describe("Post-onboarding — low balance risk scenario", () => {
  const checking = makeAccount({ name: "Checking", type: "checking", balance: 5000 });
  const templates: RecurringTemplate[] = [
    makeTemplate({ description: "Rent", amount: -25000, accountId: checking.id, dayOfMonth: 28, category: "Housing" }),
  ];

  // No transactions yet — rent is upcoming on day 28
  const result = computeAll(baseInput({
    accounts: [checking],
    recurringTemplates: templates,
  }));

  it("forecast starts at 5000", () => {
    expect(result.forecast.days[0].balance).toBe(5000);
  });

  it("balance drops on rent day", () => {
    const rentDay = result.forecast.days.find(d => d.events.includes("Rent"));
    expect(rentDay).toBeDefined();
    // After rent: balance should drop by 25000 from wherever it was
  });

  it("forecast goes negative after rent deduction", () => {
    // Starting balance is 5000, rent is 25000 → will go very negative
    expect(result.forecast.lowestBalance).toBeLessThan(0);
  });

  it("buffer status is risky or tight", () => {
    expect(["risky", "tight"]).toContain(result.forecast.bufferStatus);
  });

  it("risk window is not None", () => {
    expect(result.forecast.riskWindowLabel).not.toBe("None");
  });

  it("days until risk reflects when balance drops below threshold", () => {
    expect(result.forecast.daysUntilRisk).toBeLessThan(31);
  });
});

// ═══════════════════════════════════════════════
// 23. POST-ONBOARDING — EXPENSES ONLY, NO INCOME
//     User adds account + expenses but skips income
// ═══════════════════════════════════════════════
describe("Post-onboarding — expenses only, no income", () => {
  const checking = makeAccount({ name: "Checking", type: "checking", balance: 80000 });
  const templates: RecurringTemplate[] = [
    makeTemplate({ description: "Rent", amount: -20000, accountId: checking.id, dayOfMonth: 1, category: "Housing" }),
    makeTemplate({ description: "Groceries", amount: -5000, accountId: checking.id, dayOfMonth: 7, category: "Food & Dining" }),
  ];

  // Simulate auto-gen: day 1 and day 7 already passed (today is day 23)
  const txs = [
    makeTx({ accountId: checking.id, amount: -20000, date: "2026-03-01T12:00:00Z", category: "Housing", isRecurring: true }),
    makeTx({ accountId: checking.id, amount: -5000, date: "2026-03-07T12:00:00Z", category: "Food & Dining", isRecurring: true }),
  ];

  const result = computeAll(baseInput({
    accounts: [checking],
    transactions: txs,
    recurringTemplates: templates,
  }));

  it("computed balance = 80000 - 20000 - 5000 = 55000", () => {
    expect(result.computedAccounts[0].balance).toBe(55000);
  });

  it("current month income is 0 (no income set up)", () => {
    expect(result.currentMonthIncome).toBe(0);
  });

  it("current month expenses are 25000", () => {
    expect(result.currentMonthExpenses).toBe(25000);
  });

  it("savings rate is 0 (no income)", () => {
    expect(result.savingsRate).toBe(0);
  });

  it("forecast starts at 55000", () => {
    expect(result.forecast.days[0].balance).toBe(55000);
  });

  it("has NOT logged income this month", () => {
    expect(result.hasLoggedIncomeThisMonth).toBe(false);
  });

  it("expected monthly income is 0 (no salary history or settings)", () => {
    expect(result.expectedMonthlyIncome).toBe(0);
  });

  it("runway = net worth / avg monthly expenses", () => {
    // avgMonthlyExpenses = 25000 (1 month of data)
    // net worth = 55000
    // runway = 55000 / 25000 = 2.2
    expect(result.runwayMonths).toBe(2.2);
  });
});

// ═══════════════════════════════════════════════
// 24. POST-ONBOARDING — CREDIT CARD ONLY
//     User only has a credit card, no bank account
// ═══════════════════════════════════════════════
describe("Post-onboarding — credit card only (negative balance)", () => {
  const credit = makeAccount({ name: "Amex", type: "credit", balance: -25000 });
  const result = computeAll(baseInput({ accounts: [credit] }));

  it("net worth is negative", () => {
    expect(result.totalNetWorth).toBe(-25000);
  });

  it("forecast starts at negative balance", () => {
    expect(result.forecast.days[0].balance).toBe(-25000);
  });

  it("buffer status is risky", () => {
    expect(result.forecast.bufferStatus).toBe("risky");
  });

  it("runway is 0 (negative net worth)", () => {
    expect(result.runwayMonths).toBe(0);
  });

  it("financial score is low due to debt", () => {
    expect(result.financialScore).toBeLessThanOrEqual(40);
  });
});

// ═══════════════════════════════════════════════
// 25. FORECAST GRAPH ACCURACY — verify day-by-day values
// ═══════════════════════════════════════════════
describe("Forecast graph accuracy — day by day", () => {
  const checking = makeAccount({ name: "Checking", type: "checking", balance: 50000 });
  // Rent as recurring template (expense)
  const templates: RecurringTemplate[] = [
    makeTemplate({ description: "Rent", amount: -20000, accountId: checking.id, dayOfMonth: 28, category: "Housing" }),
  ];

  // Use salarySettings for salary (not a template — templates are for bills)
  const result = computeAll(baseInput({
    accounts: [checking],
    recurringTemplates: templates,
    salarySettings: { enabled: true, amount: 80000, dayOfMonth: 25 },
  }));

  it("day 0 (today, Mar 23) = net worth", () => {
    expect(result.forecast.days[0].balance).toBe(50000);
    expect(result.forecast.days[0].isToday).toBe(true);
  });

  it("salary is credited somewhere in the forecast (isSalaryDay)", () => {
    // Salary day=25 is within the 30-day window from day 23
    const salaryDay = result.forecast.days.find(d => d.isSalaryDay);
    expect(salaryDay).toBeDefined();
    expect(salaryDay!.events).toContain("Salary");
  });

  it("rent event appears somewhere in the forecast", () => {
    const rentDay = result.forecast.days.find(d => d.events.includes("Rent"));
    expect(rentDay).toBeDefined();
  });

  it("balance jumps up on salary day and drops on rent day", () => {
    const days = result.forecast.days;
    const salaryIdx = days.findIndex(d => d.isSalaryDay);
    const rentIdx = days.findIndex(d => d.events.includes("Rent"));

    expect(salaryIdx).toBeGreaterThan(0);
    expect(rentIdx).toBeGreaterThan(0);

    // Salary bump: balance after > balance before
    expect(days[salaryIdx].balance).toBeGreaterThan(days[salaryIdx - 1].balance);
    // Rent drop: balance after < balance before
    expect(days[rentIdx].balance).toBeLessThan(days[rentIdx - 1].balance);
  });

  it("all forecast dates are sequential", () => {
    for (let i = 1; i < result.forecast.days.length; i++) {
      const prev = new Date(result.forecast.days[i - 1].date).getTime();
      const curr = new Date(result.forecast.days[i].date).getTime();
      expect(curr).toBeGreaterThan(prev);
    }
  });
});

// ═══════════════════════════════════════════════
// 26. ALERT SYSTEM WITH FRESH USER
// ═══════════════════════════════════════════════
describe("Alert system", () => {
  it("fresh user has 0 unread alerts", () => {
    const r = computeAll(baseInput());
    expect(r.unreadAlertCount).toBe(0);
  });

  it("unread alerts are counted correctly", () => {
    const r = computeAll(baseInput({
      alerts: [
        { id: "1", read: false },
        { id: "2", read: false },
        { id: "3", read: true },
      ],
    }));
    expect(r.unreadAlertCount).toBe(2);
  });

  it("all-read alerts = 0 unread", () => {
    const r = computeAll(baseInput({
      alerts: [
        { id: "1", read: true },
        { id: "2", read: true },
      ],
    }));
    expect(r.unreadAlertCount).toBe(0);
  });
});

// ═══════════════════════════════════════════════
// 27. MONTHLY SNAPSHOTS GRAPH DATA — post-onboarding
// ═══════════════════════════════════════════════
describe("Monthly snapshots graph data — post-onboarding", () => {
  const checking = makeAccount({ name: "Checking", type: "checking", balance: 0 });

  it("single month of data creates at least 6 snapshots with current month populated", () => {
    const txs = [
      makeTx({ accountId: checking.id, amount: 80000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: checking.id, amount: -30000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];
    const r = computeAll(baseInput({ accounts: [checking], transactions: txs }));

    expect(r.monthlySnapshots.length).toBeGreaterThanOrEqual(6);

    // Current month should show actual data
    const march = r.monthlySnapshots.find(s => s.month === "2026-03");
    expect(march).toBeDefined();
    expect(march!.income).toBe(80000);
    expect(march!.expenses).toBe(30000);
    expect(march!.net).toBe(50000);

    // Previous months should be 0
    const feb = r.monthlySnapshots.find(s => s.month === "2026-02");
    expect(feb).toBeDefined();
    expect(feb!.income).toBe(0);
    expect(feb!.expenses).toBe(0);
  });

  it("multi-month data populates all relevant snapshots", () => {
    const txs = [
      makeTx({ accountId: checking.id, amount: 60000, date: "2026-01-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: checking.id, amount: -20000, date: "2026-01-10T12:00:00Z", category: "Housing" }),
      makeTx({ accountId: checking.id, amount: 65000, date: "2026-02-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: checking.id, amount: -22000, date: "2026-02-10T12:00:00Z", category: "Housing" }),
      makeTx({ accountId: checking.id, amount: 70000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: checking.id, amount: -25000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];
    const r = computeAll(baseInput({ accounts: [checking], transactions: txs }));

    const jan = r.monthlySnapshots.find(s => s.month === "2026-01")!;
    const feb = r.monthlySnapshots.find(s => s.month === "2026-02")!;
    const mar = r.monthlySnapshots.find(s => s.month === "2026-03")!;

    expect(jan.income).toBe(60000);
    expect(jan.expenses).toBe(20000);
    expect(feb.income).toBe(65000);
    expect(feb.expenses).toBe(22000);
    expect(mar.income).toBe(70000);
    expect(mar.expenses).toBe(25000);
  });
});

// ═══════════════════════════════════════════════
// 17. HELPER FUNCTIONS
// ═══════════════════════════════════════════════
describe("Helper functions", () => {
  it("monthKey returns YYYY-MM format", () => {
    expect(monthKey("2026-03-23T12:00:00Z")).toBe("2026-03");
    expect(monthKey("2025-12-01T00:00:00Z")).toBe("2025-12");
    expect(monthKey("2026-01-15T12:00:00Z")).toBe("2026-01");
  });

  it("monthLabel includes year", () => {
    const label = monthLabel("2026-03");
    expect(label).toMatch(/Mar/);
    expect(label).toMatch(/26/);
  });
});

// ═══════════════════════════════════════════════
// ONBOARDING INTEGRATION: Exact user scenario
// Savings ₹10,000, Salary ₹1,000/mo on day 1,
// Rent ₹200 on day 1, Electricity ₹100 on day 5, Internet ₹100 on day 10
// Date: March 23, 2026
// After onboarding, generateFromTemplates creates:
//   - Salary tx: +1000 (income category → positive)
//   - Rent tx: -200, Electricity tx: -100, Internet tx: -100
// Templates store positive amounts; generateFromTemplates handles the sign.
// ═══════════════════════════════════════════════
describe("Onboarding integration — Savings 10k, Salary 1k, 3 bills", () => {
  const acctId = "onb-acct-1";
  const acct = makeAccount({ id: acctId, name: "Savings", type: "savings", balance: 10000 });

  // Transactions generated by generateFromTemplates after onboarding
  const salaryTx = makeTx({
    accountId: acctId, amount: 1000, date: new Date(2026, 2, 1).toISOString(),
    description: "Salary", category: "Salary", isRecurring: true,
  });
  const rentTx = makeTx({
    accountId: acctId, amount: -200, date: new Date(2026, 2, 1).toISOString(),
    description: "Rent / Mortgage", category: "Housing", isRecurring: true,
  });
  const elecTx = makeTx({
    accountId: acctId, amount: -100, date: new Date(2026, 2, 5).toISOString(),
    description: "Electricity", category: "Utilities", isRecurring: true,
  });
  const netTx = makeTx({
    accountId: acctId, amount: -100, date: new Date(2026, 2, 10).toISOString(),
    description: "Internet", category: "Utilities", isRecurring: true,
  });

  // Templates store positive amounts (convention matches recurring dialog)
  const salaryTmpl = makeTemplate({
    description: "Salary", amount: 1000, accountId: acctId,
    dayOfMonth: 1, category: "Salary",
  });
  const rentTmpl = makeTemplate({
    description: "Rent / Mortgage", amount: 200, accountId: acctId,
    dayOfMonth: 1, category: "Housing",
  });
  const elecTmpl = makeTemplate({
    description: "Electricity", amount: 100, accountId: acctId,
    dayOfMonth: 5, category: "Utilities",
  });
  const netTmpl = makeTemplate({
    description: "Internet", amount: 100, accountId: acctId,
    dayOfMonth: 10, category: "Utilities",
  });

  const result = computeAll(baseInput({
    accounts: [acct],
    transactions: [salaryTx, rentTx, elecTx, netTx],
    recurringTemplates: [salaryTmpl, rentTmpl, elecTmpl, netTmpl],
    salarySettings: { enabled: true, amount: 1000, dayOfMonth: 1 },
  }));

  it("net worth = 10000 + 1000 - 200 - 100 - 100 = 10600", () => {
    expect(result.totalNetWorth).toBe(10600);
  });

  it("current month income = 1000 (salary transaction)", () => {
    expect(result.currentMonthIncome).toBe(1000);
  });

  it("current month expenses = 400 (rent + elec + net)", () => {
    expect(result.currentMonthExpenses).toBe(400);
  });

  it("current month net = +600", () => {
    expect(result.currentMonthNet).toBe(600);
  });

  it("forecast day 0 = current net worth = 10600", () => {
    expect(result.forecast.days[0].balance).toBe(10600);
  });

  it("forecast does NOT double-credit salary for current month (credits next month)", () => {
    // hasLoggedIncomeThisMonth = true for March, so forecast skip current month salary
    // But the next occurrence of day 1 (next month) IS credited — that's correct
    // Use dayLabel to avoid timezone issues with date string parsing
    const salaryDays = result.forecast.days.filter(d => d.isSalaryDay);
    expect(salaryDays).toHaveLength(1);
    expect(salaryDays[0].dayLabel).toMatch(/Apr/);
  });

  it("salary template is excluded from recurringByDay (handled by salarySettings)", () => {
    // Bills should still appear in forecast, but salary should not show as a bill
    const day1Events = result.forecast.days
      .filter(d => new Date(d.date).getDate() === 1 && !d.isToday)
      .flatMap(d => d.events);
    expect(day1Events).not.toContain("Salary");
  });

  it("end of month balance is reasonable", () => {
    expect(result.forecast.endOfMonthBalance).toBeGreaterThanOrEqual(10000);
  });

  it("lowest balance is healthy", () => {
    expect(result.forecast.lowestBalance).toBeGreaterThanOrEqual(9800);
  });

  it("buffer status is healthy (large balance vs small expenses)", () => {
    expect(result.forecast.bufferStatus).toBe("healthy");
  });

  it("risk window is None (balance never drops near zero)", () => {
    expect(result.forecast.riskWindowLabel).toBe("None");
  });
});

// ═══════════════════════════════════════════════
// HERO CARD STATE TESTS
// Tests the 3 states: Safe (green), Warning (yellow), Risk (red)
// Safe: daysUntilRisk > 14
// Warning: daysUntilRisk > 5 && <= 14
// Risk: daysUntilRisk <= 5
// daysUntilRisk = 31 when no forecast day drops below buffer threshold
// Buffer threshold = 25% of avgMonthlyExpenses
// ═══════════════════════════════════════════════

describe("Hero card — SAFE state (green)", () => {
  // Salary account with healthy balance, no big recurring expenses
  // Buffer threshold = 25% of avgMonthlyExpenses
  // With small expenses, balance stays well above buffer for 30 days
  const checking = makeAccount({ name: "Salary", type: "checking", balance: 100000 });
  const txs = [
    makeTx({ accountId: checking.id, amount: 80000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
    makeTx({ accountId: checking.id, amount: -5000, date: "2026-03-05T12:00:00Z", category: "Food & Dining" }),
  ];

  const result = computeAll(baseInput({
    accounts: [checking],
    transactions: txs,
    salarySettings: { enabled: true, amount: 80000, dayOfMonth: 1 },
  }));

  it("daysUntilRisk > 14 (safe)", () => {
    expect(result.forecast.daysUntilRisk).toBeGreaterThan(14);
  });

  it("buffer status is healthy", () => {
    expect(result.forecast.bufferStatus).toBe("healthy");
  });

  it("lowest balance stays positive and above buffer", () => {
    const bufferThreshold = Math.round(result.avgMonthlyExpenses * 0.25);
    expect(result.forecast.lowestBalance).toBeGreaterThanOrEqual(bufferThreshold);
  });

  it("risk window label is None", () => {
    expect(result.forecast.riskWindowLabel).toBe("None");
  });

  it("forecast starts at spendable balance", () => {
    expect(result.forecast.days[0].balance).toBe(result.spendableBalance);
  });
});

describe("Hero card — WARNING state (yellow)", () => {
  // Checking balance: moderate — will dip below buffer around day 10
  // Use a second account for expense history to avoid inflating checking balance
  const checking = makeAccount({ name: "Salary", type: "checking", balance: 23000 });
  const savings = makeAccount({ name: "Savings", type: "savings", balance: 0 });

  // Expense history on savings (keeps checking balance clean)
  // avg monthly expenses needs to be ~40000 so buffer = 10000
  const txs = [
    makeTx({ accountId: savings.id, amount: -40000, date: "2026-02-10T12:00:00Z", category: "Housing" }),
    makeTx({ accountId: savings.id, amount: -40000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
  ];

  // Recurring bill on day 28 drains checking below buffer
  // 15000 start, daily discretionary ~1333/day (40000/30), day ~10 balance ≈ 15000 - 13330 = 1670 < 10000 buffer
  const templates: RecurringTemplate[] = [];

  const result = computeAll(baseInput({
    accounts: [checking, savings],
    transactions: txs,
    recurringTemplates: templates,
  }));

  it("daysUntilRisk is in warning range (6-14)", () => {
    expect(result.forecast.daysUntilRisk).toBeGreaterThan(5);
    expect(result.forecast.daysUntilRisk).toBeLessThanOrEqual(14);
  });

  it("buffer status is risky (balance dips below buffer)", () => {
    expect(result.forecast.bufferStatus).toBe("risky");
  });

  it("forecast has 30 days", () => {
    expect(result.forecast.days).toHaveLength(30);
  });

  it("spendable balance is the checking account balance", () => {
    expect(result.spendableBalance).toBe(23000);
  });
});

describe("Hero card — RISK state (red)", () => {
  // Very small checking balance, large avg expenses → buffer is high, immediate risk
  const checking = makeAccount({ name: "Salary", type: "checking", balance: 200 });
  const savings = makeAccount({ name: "Savings", type: "savings", balance: 0 });

  // Expense history on savings to establish avgMonthlyExpenses (~40000)
  // Buffer = 40000 * 0.25 = 10000
  // Checking balance = 200, immediately below buffer → daysUntilRisk = 0
  const txs = [
    makeTx({ accountId: savings.id, amount: -40000, date: "2026-02-10T12:00:00Z", category: "Housing" }),
    makeTx({ accountId: savings.id, amount: -40000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
  ];

  const result = computeAll(baseInput({
    accounts: [checking, savings],
    transactions: txs,
  }));

  it("daysUntilRisk <= 5 (risk state)", () => {
    expect(result.forecast.daysUntilRisk).toBeLessThanOrEqual(5);
  });

  it("buffer status is risky", () => {
    expect(result.forecast.bufferStatus).toBe("risky");
  });

  it("lowest balance is below buffer threshold", () => {
    const bufferThreshold = Math.round(result.avgMonthlyExpenses * 0.25);
    expect(result.forecast.lowestBalance).toBeLessThan(bufferThreshold);
  });

  it("risk window label is not None", () => {
    expect(result.forecast.riskWindowLabel).not.toBe("None");
  });

  it("spendable balance is the checking account balance", () => {
    expect(result.spendableBalance).toBe(200);
  });
});

describe("Hero card — state transitions via salary arrival", () => {
  // Before salary: tiny checking balance → risk
  // After salary: salary arrives into checking → safe
  const checkingBefore = makeAccount({ name: "Salary", type: "checking", balance: 100 });
  const savings = makeAccount({ name: "Savings", type: "savings", balance: 0 });

  // Expenses on savings account to establish avgMonthlyExpenses (~30000)
  // Buffer = 30000 * 0.25 = 7500
  const baseTxs = [
    makeTx({ accountId: savings.id, amount: -30000, date: "2026-02-10T12:00:00Z", category: "Housing" }),
    makeTx({ accountId: savings.id, amount: -30000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
  ];

  const beforeSalary = computeAll(baseInput({
    accounts: [checkingBefore, savings],
    transactions: baseTxs,
    salarySettings: { enabled: true, amount: 50000, dayOfMonth: 1 },
  }));

  // After salary arrives — checking balance jumps by 50000
  const checkingAfter = makeAccount({ id: checkingBefore.id, name: "Salary", type: "checking", balance: 50100 });

  const afterSalary = computeAll(baseInput({
    accounts: [checkingAfter, savings],
    transactions: baseTxs,
    salarySettings: { enabled: true, amount: 50000, dayOfMonth: 1 },
  }));

  it("before salary: balance is very low", () => {
    expect(beforeSalary.spendableBalance).toBeLessThan(1000);
  });

  it("before salary: at risk or warning", () => {
    expect(beforeSalary.forecast.daysUntilRisk).toBeLessThanOrEqual(14);
  });

  it("after salary: spendable balance increased significantly", () => {
    expect(afterSalary.spendableBalance).toBeGreaterThan(beforeSalary.spendableBalance);
  });

  it("after salary: state improves (more days until risk)", () => {
    expect(afterSalary.forecast.daysUntilRisk).toBeGreaterThan(beforeSalary.forecast.daysUntilRisk);
  });

  it("after salary: buffer status improves", () => {
    const statusRank = { risky: 0, tight: 1, healthy: 2 };
    expect(statusRank[afterSalary.forecast.bufferStatus]).toBeGreaterThanOrEqual(
      statusRank[beforeSalary.forecast.bufferStatus]
    );
  });
});

describe("Hero card — edge case: exactly at buffer threshold", () => {
  // Balance exactly at buffer threshold boundary
  const checking = makeAccount({ name: "Salary", type: "checking", balance: 10000 });
  const txs = [
    makeTx({ accountId: checking.id, amount: -5000, date: "2026-03-01T12:00:00Z", category: "Food & Dining" }),
  ];

  const result = computeAll(baseInput({
    accounts: [checking],
    transactions: txs,
  }));

  it("forecast generates 30 days", () => {
    expect(result.forecast.days).toHaveLength(30);
  });

  it("daysUntilRisk is a valid number", () => {
    expect(result.forecast.daysUntilRisk).toBeGreaterThanOrEqual(0);
    expect(result.forecast.daysUntilRisk).toBeLessThanOrEqual(31);
  });

  it("buffer status is one of the valid values", () => {
    expect(["healthy", "tight", "risky"]).toContain(result.forecast.bufferStatus);
  });
});

describe("Hero card — savings-only account (no salary account)", () => {
  // No checking account, only savings → spendableBalance falls back to savings
  const savings = makeAccount({ name: "Savings", type: "savings", balance: 50000 });
  const txs = [
    makeTx({ accountId: savings.id, amount: -5000, date: "2026-03-10T12:00:00Z", category: "Food & Dining" }),
  ];

  const result = computeAll(baseInput({
    accounts: [savings],
    transactions: txs,
  }));

  it("spendable balance falls back to savings", () => {
    expect(result.spendableBalance).toBe(45000);
  });

  it("forecast starts at savings balance", () => {
    expect(result.forecast.days[0].balance).toBe(result.spendableBalance);
  });

  it("is safe with large savings", () => {
    expect(result.forecast.daysUntilRisk).toBeGreaterThan(14);
  });
});

// ═══════════════════════════════════════════════
// HEALTH SCORE — 5-Factor Breakdown Tests
// ═══════════════════════════════════════════════
describe("Health score — computeHealthScore unit tests", () => {
  const defaultOpts = {
    savingsRate: 0,
    emergencyFundBalance: 0,
    hasSavingsAccounts: false,
    avgMonthlyExpenses: 1,
    debtBalance: 0,
    avgMonthlyIncome: 0,
    budgets: {} as Record<string, number>,
    categorySpending: new Map<string, number>(),
    investmentValue: 0,
    liquidBalance: 0,
  };

  // ── Grade boundaries ──
  describe("Grade boundaries", () => {
    it("A grade for score >= 80", () => {
      const r = computeHealthScore({
        ...defaultOpts,
        savingsRate: 25, emergencyFundBalance: 480000, hasSavingsAccounts: true, avgMonthlyExpenses: 60000, avgMonthlyIncome: 100000,
        investmentValue: 50000, liquidBalance: 50000,
      });
      expect(r.total).toBeGreaterThanOrEqual(80);
      expect(r.grade).toBe("A");
    });

    it("B grade for score 60-79", () => {
      const r = computeHealthScore({
        ...defaultOpts,
        savingsRate: 15, emergencyFundBalance: 200000, hasSavingsAccounts: true, avgMonthlyExpenses: 50000, avgMonthlyIncome: 50000,
        investmentValue: 10000, liquidBalance: 50000,
      });
      expect(r.total).toBeGreaterThanOrEqual(60);
      expect(r.total).toBeLessThan(80);
      expect(r.grade).toBe("B");
    });

    it("C grade for score 40-59", () => {
      const r = computeHealthScore({
        ...defaultOpts,
        savingsRate: 5, emergencyFundBalance: 60000, hasSavingsAccounts: true, avgMonthlyExpenses: 30000, avgMonthlyIncome: 30000,
      });
      expect(r.total).toBeGreaterThanOrEqual(40);
      expect(r.total).toBeLessThan(60);
      expect(r.grade).toBe("C");
    });

    it("D grade for score 20-39", () => {
      const r = computeHealthScore({
        ...defaultOpts,
        savingsRate: 3, emergencyFundBalance: 15000, hasSavingsAccounts: true, avgMonthlyExpenses: 30000,
        debtBalance: -200000, avgMonthlyIncome: 30000,
      });
      expect(r.total).toBeGreaterThanOrEqual(20);
      expect(r.total).toBeLessThan(40);
      expect(r.grade).toBe("D");
    });

    it("F grade for score < 20", () => {
      const r = computeHealthScore({
        ...defaultOpts,
        savingsRate: 0, emergencyFundBalance: 0, hasSavingsAccounts: true, avgMonthlyExpenses: 50000,
        debtBalance: -1000000, avgMonthlyIncome: 30000,
        budgets: { "Food & Dining": 5000, Housing: 10000 },
        categorySpending: new Map([["Food & Dining", 20000], ["Housing", 30000]]),
      });
      expect(r.total).toBeLessThan(20);
      expect(r.grade).toBe("F");
    });
  });

  // ── Factor 1: Savings Rate ──
  describe("Savings Rate factor", () => {
    it("0% savings → score 0", () => {
      const r = computeHealthScore({ ...defaultOpts, savingsRate: 0 });
      expect(r.factors[0].label).toBe("Savings Rate");
      expect(r.factors[0].score).toBe(0);
    });

    it("10% savings → score 10", () => {
      const r = computeHealthScore({ ...defaultOpts, savingsRate: 10 });
      expect(r.factors[0].score).toBe(10);
    });

    it("20% savings → score 20 (max)", () => {
      const r = computeHealthScore({ ...defaultOpts, savingsRate: 20 });
      expect(r.factors[0].score).toBe(20);
    });

    it("50% savings → capped at 20", () => {
      const r = computeHealthScore({ ...defaultOpts, savingsRate: 50 });
      expect(r.factors[0].score).toBe(20);
    });

    it("negative savings → score 0", () => {
      const r = computeHealthScore({ ...defaultOpts, savingsRate: -10 });
      expect(r.factors[0].score).toBe(0);
    });
  });

  // ── Factor 2: Emergency Fund ──
  describe("Emergency Fund factor", () => {
    it("0 savings → score 0", () => {
      const r = computeHealthScore({ ...defaultOpts, emergencyFundBalance: 0, avgMonthlyExpenses: 10000 });
      expect(r.factors[1].label).toBe("Emergency Fund");
      expect(r.factors[1].score).toBe(0);
    });

    it("3 months of savings → score 10", () => {
      const r = computeHealthScore({ ...defaultOpts, emergencyFundBalance: 30000, hasSavingsAccounts: true, avgMonthlyExpenses: 10000 });
      expect(r.factors[1].score).toBe(10);
    });

    it("6 months of savings → score 20 (max)", () => {
      const r = computeHealthScore({ ...defaultOpts, emergencyFundBalance: 60000, hasSavingsAccounts: true, avgMonthlyExpenses: 10000 });
      expect(r.factors[1].score).toBe(20);
    });

    it("12 months of savings → capped at 20", () => {
      const r = computeHealthScore({ ...defaultOpts, emergencyFundBalance: 120000, hasSavingsAccounts: true, avgMonthlyExpenses: 10000 });
      expect(r.factors[1].score).toBe(20);
    });

    it("0 expenses with savings → score 0 (no baseline to measure)", () => {
      const r = computeHealthScore({ ...defaultOpts, emergencyFundBalance: 50000, hasSavingsAccounts: true, avgMonthlyExpenses: 0 });
      expect(r.factors[1].score).toBe(0);
    });

    it("no savings account but checking balance → uses checking as fallback", () => {
      const r = computeHealthScore({ ...defaultOpts, emergencyFundBalance: 60000, hasSavingsAccounts: false, avgMonthlyExpenses: 10000 });
      expect(r.factors[1].score).toBe(20);
      expect(r.factors[1].tip).toContain("savings account");
    });

    it("has savings account → tip does not suggest opening one", () => {
      const r = computeHealthScore({ ...defaultOpts, emergencyFundBalance: 60000, hasSavingsAccounts: true, avgMonthlyExpenses: 10000 });
      expect(r.factors[1].tip).not.toContain("savings account");
    });
  });

  // ── Factor 3: Debt Management ──
  describe("Debt Management factor", () => {
    it("no debt → score 20", () => {
      const r = computeHealthScore({ ...defaultOpts, debtBalance: 0, avgMonthlyIncome: 50000 });
      expect(r.factors[2].label).toBe("Debt Management");
      expect(r.factors[2].score).toBe(20);
    });

    it("low debt (10% DTI) → score ~18", () => {
      // dti = 60000 / (50000*12) = 0.1 → debtScore = 20 - 0.1*20 = 18
      const r = computeHealthScore({ ...defaultOpts, debtBalance: -60000, avgMonthlyIncome: 50000 });
      expect(r.factors[2].score).toBe(18);
    });

    it("high debt (100% DTI) → score 0", () => {
      // dti = 600000 / (50000*12) = 1.0 → debtScore = 0
      const r = computeHealthScore({ ...defaultOpts, debtBalance: -600000, avgMonthlyIncome: 50000 });
      expect(r.factors[2].score).toBe(0);
    });

    it("0 income with 0 debt → dti=0 → score 20", () => {
      const r = computeHealthScore({ ...defaultOpts, debtBalance: 0, avgMonthlyIncome: 0 });
      expect(r.factors[2].score).toBe(20);
    });
  });

  // ── Factor 4: Budget Discipline ──
  describe("Budget Discipline factor", () => {
    it("no budgets set → default score 20", () => {
      const r = computeHealthScore({ ...defaultOpts, budgets: {} });
      expect(r.factors[3].label).toBe("Budget Discipline");
      expect(r.factors[3].score).toBe(20);
    });

    it("all budgets met → score 20", () => {
      const budgets = { "Food & Dining": 5000, Housing: 15000 };
      const spending = new Map([["Food & Dining", 4000], ["Housing", 14000]]);
      const r = computeHealthScore({ ...defaultOpts, budgets, categorySpending: spending });
      expect(r.factors[3].score).toBe(20);
    });

    it("half budgets over → score 10", () => {
      const budgets = { "Food & Dining": 5000, Housing: 15000 };
      const spending = new Map([["Food & Dining", 6000], ["Housing", 14000]]);
      const r = computeHealthScore({ ...defaultOpts, budgets, categorySpending: spending });
      expect(r.factors[3].score).toBe(10);
    });

    it("all budgets busted → score 0", () => {
      const budgets = { "Food & Dining": 5000, Housing: 15000 };
      const spending = new Map([["Food & Dining", 6000], ["Housing", 16000]]);
      const r = computeHealthScore({ ...defaultOpts, budgets, categorySpending: spending });
      expect(r.factors[3].score).toBe(0);
    });

    it("budget with no spending → under budget (score 20)", () => {
      const budgets = { Shopping: 3000 };
      const r = computeHealthScore({ ...defaultOpts, budgets, categorySpending: new Map() });
      expect(r.factors[3].score).toBe(20);
    });
  });

  // ── Factor 5: Investment Health ──
  describe("Investment Health factor", () => {
    it("no investments → score 0", () => {
      const r = computeHealthScore({ ...defaultOpts, investmentValue: 0, liquidBalance: 50000 });
      expect(r.factors[4].label).toBe("Investment Health");
      expect(r.factors[4].score).toBe(0);
    });

    it("10% invested → score ~7", () => {
      // investPct = 10000/(90000+10000)*100 = 10%
      // investScore = min(10/30*20, 20) = 6.67 → round = 7
      const r = computeHealthScore({ ...defaultOpts, investmentValue: 10000, liquidBalance: 90000 });
      expect(r.factors[4].score).toBe(7);
    });

    it("30% invested → score 20 (max)", () => {
      // investPct = 30000/(70000+30000)*100 = 30%
      const r = computeHealthScore({ ...defaultOpts, investmentValue: 30000, liquidBalance: 70000 });
      expect(r.factors[4].score).toBe(20);
    });

    it("50% invested → capped at 20", () => {
      const r = computeHealthScore({ ...defaultOpts, investmentValue: 50000, liquidBalance: 50000 });
      expect(r.factors[4].score).toBe(20);
    });
  });

  // ── Tips validation ──
  describe("Tips are meaningful strings", () => {
    it("all 5 factors have non-empty tips", () => {
      const r = computeHealthScore(defaultOpts);
      expect(r.factors).toHaveLength(5);
      for (const factor of r.factors) {
        expect(factor.tip).toBeTruthy();
        expect(factor.tip.length).toBeGreaterThan(5);
      }
    });
  });

  // ── Total is always 0-100 ──
  describe("Total is bounded", () => {
    it("total is between 0 and 100", () => {
      const r = computeHealthScore({ ...defaultOpts, savingsRate: 200, emergencyFundBalance: 1000000, avgMonthlyExpenses: 10000 });
      expect(r.total).toBeLessThanOrEqual(100);
      expect(r.total).toBeGreaterThanOrEqual(0);
    });
  });
});

// ═══════════════════════════════════════════════
// HEALTH SCORE — Integration through computeAll
// ═══════════════════════════════════════════════
describe("Health score — computeAll integration", () => {
  it("healthBreakdown is included in computeAll output", () => {
    const r = computeAll(baseInput());
    expect(r.healthBreakdown).toBeDefined();
    expect(r.healthBreakdown.total).toBe(r.financialScore);
    expect(r.healthBreakdown.factors).toHaveLength(5);
  });

  it("financialScore matches healthBreakdown.total", () => {
    const acct = makeAccount({ name: "Checking", type: "checking", balance: 20000 });
    const txs = [
      makeTx({ accountId: acct.id, amount: 50000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: acct.id, amount: -15000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];
    const r = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    expect(r.financialScore).toBe(r.healthBreakdown.total);
  });

  it("budgets flow through to computeAll and affect score", () => {
    const acct = makeAccount({ name: "Checking", type: "checking", balance: 10000 });
    const txs = [
      makeTx({ accountId: acct.id, amount: 50000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: acct.id, amount: -5000, date: "2026-03-05T12:00:00Z", category: "Food & Dining" }),
      makeTx({ accountId: acct.id, amount: -10000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];

    // Without budgets (default = 20 pts)
    const noBudgets = computeAll(baseInput({ accounts: [acct], transactions: txs }));

    // With budgets that are all busted (0 pts)
    const bustedBudgets = computeAll(baseInput({
      accounts: [acct], transactions: txs,
      budgets: { "Food & Dining": 2000, Housing: 5000 },
    }));

    expect(bustedBudgets.financialScore).toBeLessThan(noBudgets.financialScore);
    expect(bustedBudgets.healthBreakdown.factors[3].score).toBe(0); // Budget Discipline
  });

  it("investments improve health score", () => {
    const acct = makeAccount({ name: "Checking", type: "checking", balance: 50000 });
    const txs = [
      makeTx({ accountId: acct.id, amount: 60000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: acct.id, amount: -20000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];

    const noInv = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    const withInv = computeAll(baseInput({
      accounts: [acct], transactions: txs,
      investments: [makeInvestment({ name: "Stocks", units: 100, buyPrice: 500, currentPrice: 600 })],
    }));

    expect(withInv.financialScore).toBeGreaterThan(noInv.financialScore);
    expect(withInv.healthBreakdown.factors[4].score).toBeGreaterThan(0); // Investment Health
  });

  it("debt reduces health score vs no debt", () => {
    const acct = makeAccount({ name: "Checking", type: "checking", balance: 30000 });
    const txs = [
      makeTx({ accountId: acct.id, amount: 50000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: acct.id, amount: -15000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];

    const clean = computeAll(baseInput({ accounts: [acct], transactions: txs }));
    const loan = makeAccount({ name: "Loan", type: "loan", balance: -200000 });
    const withDebt = computeAll(baseInput({ accounts: [acct, loan], transactions: txs }));

    expect(withDebt.healthBreakdown.factors[2].score).toBeLessThan(clean.healthBreakdown.factors[2].score);
    expect(withDebt.financialScore).toBeLessThan(clean.financialScore);
  });

  it("emergency fund: savings accounts preferred, checking fallback excludes credit/loan", () => {
    const checking = makeAccount({ name: "Checking", type: "checking", balance: 100000 });
    const savings = makeAccount({ name: "Savings", type: "savings", balance: 60000 });
    const credit = makeAccount({ name: "CC", type: "credit", balance: -5000 });
    const txs = [
      makeTx({ accountId: checking.id, amount: 50000, date: "2026-03-01T12:00:00Z", category: "Salary" }),
      makeTx({ accountId: checking.id, amount: -10000, date: "2026-03-10T12:00:00Z", category: "Housing" }),
    ];

    // With savings account → emergency fund based on savings (60000 / 10000 = 6 months → 20/20)
    const withSavings = computeAll(baseInput({ accounts: [checking, savings, credit], transactions: txs }));
    expect(withSavings.healthBreakdown.factors[1].label).toBe("Emergency Fund");
    expect(withSavings.healthBreakdown.factors[1].score).toBe(20);

    // Without savings account → fallback to positive checking balance
    // checking computed balance = 100000 + 50000 - 10000 = 140000, 140000/10000 = 14 months → 20/20
    const noSavings = computeAll(baseInput({ accounts: [checking, credit], transactions: txs }));
    expect(noSavings.healthBreakdown.factors[1].score).toBe(20);
    // But tip should suggest a savings account
    expect(noSavings.healthBreakdown.factors[1].tip).toContain("savings account");
  });

  it("emergency fund excludes credit cards even in fallback", () => {
    const credit = makeAccount({ name: "CC", type: "credit", balance: -20000 });
    const txs = [
      makeTx({ accountId: credit.id, amount: -5000, date: "2026-03-01T12:00:00Z", category: "Shopping" }),
    ];
    const r = computeAll(baseInput({ accounts: [credit], transactions: txs }));
    // No savings, no checking → emergency fund = 0
    expect(r.healthBreakdown.factors[1].score).toBe(0);
  });
});
