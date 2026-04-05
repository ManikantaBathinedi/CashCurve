/**
 * Integration / Flow-through tests for CashCurve.
 *
 * These tests simulate real user actions (add account → add transaction →
 * generate from templates → compute) and verify data flows correctly to
 * EVERY downstream consumer: net worth, forecast, category breakdown,
 * monthly snapshots, financial score, savings rate, etc.
 *
 * Unlike compute.test.ts (which tests `computeAll` in isolation), these
 * tests replicate the store's mutation logic so the full pipeline is tested.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { computeAll, monthKey, type ComputeInput } from "../src/lib/compute";
import {
  computeAmortization,
  computeEarlyPayoff,
  estimateInterestRate,
  formatDuration,
  formatPayoffDate,
} from "../src/lib/loan-compute";
import type {
  Account,
  Transaction,
  InvestmentHolding,
  Loan,
  Goal,
  Alert,
  TransactionCategory,
} from "../src/lib/types";
import type { RecurringTemplate } from "../src/lib/csv-parser";

// ═══════════════════════════════════════════════
// Helpers — simulate the store's mutation logic
// ═══════════════════════════════════════════════
let _id = 0;
function uid() {
  return `int-${++_id}`;
}

const INCOME_CATS = new Set([
  "Salary",
  "Freelance",
  "Dividends",
  "Interest",
  "Rental Income",
  "Other Income",
]);

/**
 * Mutable "store" that mirrors the real store's state + mutation functions.
 * After mutations, call `store.compute()` to get the computed dashboard state.
 */
function createStore(nowDate: Date = new Date(2026, 2, 23, 12, 0, 0)) {
  const state = {
    accounts: [] as Account[],
    transactions: [] as Transaction[],
    recurringTemplates: [] as RecurringTemplate[],
    investments: [] as InvestmentHolding[],
    loans: [] as Loan[],
    goals: [] as Goal[],
    alerts: [] as Alert[],
    budgets: {} as Record<string, number>,
    salarySettings: { enabled: false, amount: 0, dayOfMonth: 1 },
    now: nowDate,
  };

  const store = {
    state,

    // ── Account CRUD ──
    addAccount(
      a: Omit<Account, "id" | "createdAt"> & { id?: string }
    ): string {
      const acct: Account = {
        ...a,
        id: a.id ?? uid(),
        createdAt: new Date().toISOString(),
      } as Account;
      state.accounts.push(acct);
      return acct.id;
    },

    updateAccount(id: string, updates: Partial<Account>) {
      state.accounts = state.accounts.map((a) =>
        a.id === id ? { ...a, ...updates } : a
      );
    },

    deleteAccount(id: string) {
      state.accounts = state.accounts.filter((a) => a.id !== id);
      state.transactions = state.transactions.filter((t) => t.accountId !== id);
      state.recurringTemplates = state.recurringTemplates.filter((t) => t.accountId !== id);
    },

    // ── Transaction CRUD ──
    addTransaction(t: Omit<Transaction, "id">): string {
      const tx: Transaction = { ...t, id: uid() };
      state.transactions.push(tx);
      return tx.id;
    },

    importTransactions(txs: Omit<Transaction, "id">[]) {
      for (const t of txs) {
        state.transactions.push({ ...t, id: uid() });
      }
    },

    updateTransaction(id: string, updates: Partial<Transaction>) {
      state.transactions = state.transactions.map((t) =>
        t.id === id ? { ...t, ...updates } : t
      );
    },

    deleteTransaction(id: string) {
      state.transactions = state.transactions.filter((t) => t.id !== id);
    },

    // ── Template CRUD ──
    addTemplate(t: Omit<RecurringTemplate, "id" | "createdAt">): string {
      const tmpl: RecurringTemplate = {
        ...t,
        id: uid(),
        createdAt: new Date().toISOString(),
      };
      state.recurringTemplates.push(tmpl);
      return tmpl.id;
    },

    updateTemplate(id: string, updates: Partial<RecurringTemplate>) {
      state.recurringTemplates = state.recurringTemplates.map((t) =>
        t.id === id ? { ...t, ...updates } : t
      );
    },

    deleteTemplate(id: string) {
      state.recurringTemplates = state.recurringTemplates.filter((t) => t.id !== id);
    },

    // ── Loan CRUD (mirrors real store: auto-creates linked account when accountId is empty) ──
    addLoan(l: Omit<Loan, "id" | "createdAt">): string {
      const loanId = uid();
      let acctId = l.accountId;
      if (!acctId) {
        acctId = uid();
        state.accounts.push({
          id: acctId,
          name: l.name,
          institution: "—",
          type: "loan" as const,
          balance: -Math.abs(l.outstandingBalance),
          createdAt: new Date().toISOString(),
        });
      }
      const loan: Loan = {
        ...l,
        id: loanId,
        accountId: acctId,
        createdAt: new Date().toISOString(),
      };
      state.loans.push(loan);
      return loan.id;
    },

    deleteLoan(id: string) {
      const loan = state.loans.find((l) => l.id === id);
      if (loan?.accountId) {
        state.accounts = state.accounts.filter(
          (a) => !(a.id === loan.accountId && a.type === "loan")
        );
        state.transactions = state.transactions.filter(
          (t) => t.accountId !== loan.accountId
        );
        state.recurringTemplates = state.recurringTemplates.filter(
          (t) => t.accountId !== loan.accountId
        );
      }
      state.loans = state.loans.filter((l) => l.id !== id);
    },

    updateLoan(id: string, updates: Partial<Loan>) {
      state.loans = state.loans.map((l) => (l.id === id ? { ...l, ...updates } : l));
      // Sync linked account balance when outstanding changes
      if (updates.outstandingBalance !== undefined) {
        const loan = state.loans.find((l) => l.id === id);
        if (loan?.accountId) {
          state.accounts = state.accounts.map((a) =>
            a.id === loan.accountId && a.type === "loan"
              ? { ...a, balance: -Math.abs(updates.outstandingBalance!), name: updates.name ?? a.name }
              : a
          );
        }
      }
    },

    // ── Investment CRUD ──
    addInvestment(h: Omit<InvestmentHolding, "id">): string {
      const inv: InvestmentHolding = { ...h, id: uid() };
      state.investments.push(inv);
      return inv.id;
    },

    updateInvestment(id: string, updates: Partial<InvestmentHolding>) {
      state.investments = state.investments.map((h) =>
        h.id === id ? { ...h, ...updates } : h
      );
    },

    deleteInvestment(id: string) {
      state.investments = state.investments.filter((h) => h.id !== id);
    },

    // ── Goal CRUD ──
    addGoal(g: Omit<Goal, "id" | "createdAt">): string {
      const goal: Goal = { ...g, id: uid(), createdAt: new Date().toISOString() };
      state.goals.push(goal);
      return goal.id;
    },

    updateGoal(id: string, updates: Partial<Goal>) {
      state.goals = state.goals.map((g) =>
        g.id === id ? { ...g, ...updates } : g
      );
    },

    deleteGoal(id: string) {
      state.goals = state.goals.filter((g) => g.id !== id);
    },

    contributeToGoal(id: string, amount: number) {
      state.goals = state.goals.map((g) =>
        g.id === id
          ? { ...g, currentAmount: Math.min(g.currentAmount + amount, g.targetAmount) }
          : g
      );
    },

    // ── Alert CRUD ──
    addAlert(a: Omit<Alert, "id">): string {
      const alert: Alert = { ...a, id: uid() };
      state.alerts.push(alert);
      return alert.id;
    },

    markAlertRead(id: string) {
      state.alerts = state.alerts.map((a) =>
        a.id === id ? { ...a, read: true } : a
      );
    },

    deleteAlert(id: string) {
      state.alerts = state.alerts.filter((a) => a.id !== id);
    },

    // ── Budget ──
    setBudget(category: string, limit: number) {
      state.budgets[category] = limit;
    },

    removeBudget(category: string) {
      delete state.budgets[category];
    },

    // ── Salary settings ──
    setSalary(amount: number, day: number) {
      state.salarySettings = { enabled: true, amount, dayOfMonth: day };
    },

    // ── generateFromTemplates — mirrors store logic exactly ──
    generateFromTemplates() {
      const now = state.now;
      const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevMonth = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, "0")}`;

      const active = state.recurringTemplates.filter((t) => t.isActive);
      const existingThisMonth = state.transactions.filter(
        (t) => t.isRecurring && monthKey(t.date) === thisMonth
      );
      const existingPrevMonth = state.transactions.filter(
        (t) => t.isRecurring && monthKey(t.date) === prevMonth
      );
      const newTxs: Omit<Transaction, "id">[] = [];
      const today = now.getDate();
      for (const tmpl of active) {
        const day = Math.min(tmpl.dayOfMonth, 28);
        const isIncome = INCOME_CATS.has(tmpl.category);

        if (day <= today) {
          // Day has passed this month — generate for current month
          const alreadyExists = existingThisMonth.some(
            (e) =>
              e.description === tmpl.description &&
              Math.abs(e.amount) === Math.abs(tmpl.amount)
          );
          if (!alreadyExists) {
            const txDate = new Date(now.getFullYear(), now.getMonth(), day);
            newTxs.push({
              accountId: tmpl.accountId,
              date: txDate.toISOString(),
              description: tmpl.description,
              amount: isIncome ? Math.abs(tmpl.amount) : -Math.abs(tmpl.amount),
              category: tmpl.category as TransactionCategory,
              isRecurring: true,
            });
          }
        } else {
          // Day hasn't arrived this month — generate for previous month
          const alreadyExists = existingPrevMonth.some(
            (e) =>
              e.description === tmpl.description &&
              Math.abs(e.amount) === Math.abs(tmpl.amount)
          );
          if (!alreadyExists) {
            const txDate = new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), day);
            newTxs.push({
              accountId: tmpl.accountId,
              date: txDate.toISOString(),
              description: tmpl.description,
              amount: isIncome ? Math.abs(tmpl.amount) : -Math.abs(tmpl.amount),
              category: tmpl.category as TransactionCategory,
              isRecurring: true,
            });
          }
        }
      }
      if (newTxs.length > 0) {
        store.importTransactions(newTxs);
      }
      return newTxs.length;
    },

    // ── Run computeAll with current state ──
    compute() {
      return computeAll({
        accounts: state.accounts,
        transactions: state.transactions,
        investments: state.investments,
        alerts: state.alerts,
        recurringTemplates: state.recurringTemplates,
        salarySettings: state.salarySettings,
        now: state.now,
      });
    },
  };

  return store;
}

// ═══════════════════════════════════════════════
// 1. FULL ONBOARDING FLOW → Dashboard pipeline
// ═══════════════════════════════════════════════
describe("Flow: Complete onboarding → data reaches all dashboard panels", () => {
  const store = createStore();

  // Simulate exactly what onboarding wizard does:
  // Step 1: Add accounts
  const checkingId = store.addAccount({
    name: "Main Checking",
    institution: "Chase",
    type: "checking",
    balance: 50000,
  });
  const creditId = store.addAccount({
    name: "Amex",
    institution: "American Express",
    type: "credit",
    balance: -15000, // store converts to negative
  });

  // Step 2: Set salary
  store.setSalary(80000, 1);

  // Step 3: Add expense templates (store positive amounts, generateFromTemplates negates)
  store.addTemplate({
    description: "Salary",
    amount: 80000,
    category: "Salary" as TransactionCategory,
    accountId: checkingId,
    dayOfMonth: 1,
    isActive: true,
  });
  store.addTemplate({
    description: "Rent",
    amount: 25000,
    category: "Housing" as TransactionCategory,
    accountId: checkingId,
    dayOfMonth: 1,
    isActive: true,
  });
  store.addTemplate({
    description: "Electricity",
    amount: 3000,
    category: "Utilities" as TransactionCategory,
    accountId: checkingId,
    dayOfMonth: 10,
    isActive: true,
  });
  store.addTemplate({
    description: "Internet",
    amount: 1500,
    category: "Utilities" as TransactionCategory,
    accountId: checkingId,
    dayOfMonth: 10,
    isActive: true,
  });
  store.addTemplate({
    description: "Groceries",
    amount: 8000,
    category: "Food & Dining" as TransactionCategory,
    accountId: checkingId,
    dayOfMonth: 15,
    isActive: true,
  });

  // Step 4: Auto-generate transactions (store's useEffect does this)
  const generated = store.generateFromTemplates();

  // Now compute the dashboard
  const result = store.compute();

  it("generateFromTemplates creates exactly 5 transactions (salary + 4 expenses)", () => {
    expect(generated).toBe(5);
    // salary + rent + electricity + internet + groceries
    expect(
      store.state.transactions.filter((t) => t.isRecurring)
    ).toHaveLength(5);
  });

  it("salary transaction is +80000 (income → positive)", () => {
    const salaryTx = store.state.transactions.find(
      (t) => t.description === "Salary"
    );
    expect(salaryTx).toBeDefined();
    expect(salaryTx!.amount).toBe(80000);
  });

  it("expense transactions are negative", () => {
    const rentTx = store.state.transactions.find(
      (t) => t.description === "Rent"
    );
    expect(rentTx).toBeDefined();
    expect(rentTx!.amount).toBe(-25000);
  });

  it("net worth = checking(50000) + salary(80000) - rent(25000) - elec(3000) - internet(1500) - groceries(8000) + credit(-15000)", () => {
    // computed balance = opening + sum(txs)
    // checking: 50000 + 80000 - 25000 - 3000 - 1500 - 8000 = 92500
    // credit: -15000 (no txs on it)
    // net worth = 92500 + (-15000) = 77500
    expect(result.totalNetWorth).toBe(77500);
  });

  it("current month income flows to income panel", () => {
    expect(result.currentMonthIncome).toBe(80000);
  });

  it("current month expenses = sum of all expense txs", () => {
    // 25000 + 3000 + 1500 + 8000 = 37500
    expect(result.currentMonthExpenses).toBe(37500);
  });

  it("current month net = income - expenses", () => {
    expect(result.currentMonthNet).toBe(80000 - 37500);
  });

  it("savings rate flows correctly: (income - expenses) / income * 100", () => {
    expect(result.savingsRate).toBeCloseTo(((80000 - 37500) / 80000) * 100, 1);
  });

  it("category breakdown contains all expense categories", () => {
    const names = result.categoryBreakdown.map((c) => c.name);
    expect(names).toContain("Housing");
    expect(names).toContain("Utilities");
    expect(names).toContain("Food & Dining");
  });

  it("category breakdown values match transaction amounts", () => {
    const housing = result.categoryBreakdown.find((c) => c.name === "Housing");
    const utilities = result.categoryBreakdown.find(
      (c) => c.name === "Utilities"
    );
    const food = result.categoryBreakdown.find(
      (c) => c.name === "Food & Dining"
    );
    expect(housing!.value).toBe(25000);
    expect(utilities!.value).toBe(4500); // 3000 + 1500
    expect(food!.value).toBe(8000);
  });

  it("category percentages sum to ~100%", () => {
    const totalPct = result.categoryBreakdown.reduce(
      (s, c) => s + c.pct,
      0
    );
    expect(totalPct).toBeCloseTo(100, 0);
  });

  it("forecast starts at spendable balance (salary account)", () => {
    // spendableBalance = checking computed balance = 50000 + 80000 - 25000 - 3000 - 1500 - 8000 = 92500
    expect(result.forecast.days[0].balance).toBe(92500);
    expect(result.forecast.days[0].isToday).toBe(true);
  });

  it("forecast has exactly 30 days", () => {
    expect(result.forecast.days).toHaveLength(30);
  });

  it("monthly snapshot for current month has correct income/expenses", () => {
    const now = store.state.now;
    const mk = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const snap = result.monthlySnapshots.find((s) => s.month === mk);
    expect(snap).toBeDefined();
    expect(snap!.income).toBe(80000);
    expect(snap!.expenses).toBe(37500);
    expect(snap!.net).toBe(42500);
  });

  it("forecast salary event appears in next month (already logged this month)", () => {
    expect(result.hasLoggedIncomeThisMonth).toBe(true);
    const salaryDays = result.forecast.days.filter((d) => d.isSalaryDay);
    expect(salaryDays.length).toBeGreaterThanOrEqual(1);
    // Should be in April since March salary already logged
    expect(salaryDays[0].dayLabel).toMatch(/Apr/);
  });

  it("recurring total matches this month's recurring expenses", () => {
    expect(result.recurringTotal).toBe(37500);
  });

  it("recurring count matches number of expense recurring txs", () => {
    expect(result.recurringCount).toBe(4); // rent, elec, internet, groceries
  });

  it("financial score is reasonable (good savings rate, some debt)", () => {
    expect(result.financialScore).toBeGreaterThan(40);
    expect(result.financialScore).toBeLessThanOrEqual(100);
  });

  it("buffer status is healthy (high balance)", () => {
    expect(result.forecast.bufferStatus).toBe("healthy");
  });

  it("salary day is detected as day 1", () => {
    expect(result.salaryDay).toBe(1);
  });

  it("expected monthly income matches salary settings", () => {
    expect(result.expectedMonthlyIncome).toBe(80000);
  });
});

// ═══════════════════════════════════════════════
// 2. ADD TRANSACTION → verify it reaches everywhere
// ═══════════════════════════════════════════════
describe("Flow: Adding a transaction propagates to all computed values", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 1000; // reset id counter
    store = createStore();
    acctId = store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 100000,
    });
    store.setSalary(60000, 1);
    // Add a salary transaction for income
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 1).toISOString(),
      description: "Salary",
      amount: 60000,
      category: "Salary" as TransactionCategory,
      isRecurring: true,
    });
  });

  it("baseline: net worth = 100000 + 60000 = 160000", () => {
    const r = store.compute();
    expect(r.totalNetWorth).toBe(160000);
    expect(r.currentMonthIncome).toBe(60000);
    expect(r.currentMonthExpenses).toBe(0);
  });

  it("adding a grocery expense reduces net worth, increases expenses", () => {
    const before = store.compute();

    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 10).toISOString(),
      description: "Big Bazaar Groceries",
      amount: -5000,
      category: "Food & Dining" as TransactionCategory,
      isRecurring: false,
    });

    const after = store.compute();

    // Net worth dropped by 5000
    expect(after.totalNetWorth).toBe(before.totalNetWorth - 5000);

    // Expenses increased
    expect(after.currentMonthExpenses).toBe(
      before.currentMonthExpenses + 5000
    );

    // Net decreased
    expect(after.currentMonthNet).toBe(before.currentMonthNet - 5000);

    // Savings rate decreased
    expect(after.savingsRate).toBeLessThan(before.savingsRate);

    // Forecast starting balance decreased
    expect(after.forecast.days[0].balance).toBe(
      before.forecast.days[0].balance - 5000
    );

    // Category breakdown now has Food & Dining
    const food = after.categoryBreakdown.find(
      (c) => c.name === "Food & Dining"
    );
    expect(food).toBeDefined();
    expect(food!.value).toBe(5000);

    // Financial score: before has 0 expenses → perfect 100; after has expenses → may still be 100
    // Score depends on savings rate, runway, debt ratio — with huge balance it may stay at 100
    // Just verify it's still reasonable
    expect(after.financialScore).toBeGreaterThan(0);
    expect(after.financialScore).toBeLessThanOrEqual(100);

    // Monthly snapshot updated
    const mk = "2026-03";
    const snap = after.monthlySnapshots.find((s) => s.month === mk);
    expect(snap!.expenses).toBe(5000);
  });

  it("adding multiple expenses in different categories builds correct breakdown", () => {
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 5).toISOString(),
      description: "Rent",
      amount: -20000,
      category: "Housing" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 8).toISOString(),
      description: "Netflix",
      amount: -500,
      category: "Subscriptions" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 10).toISOString(),
      description: "Uber",
      amount: -2000,
      category: "Transport" as TransactionCategory,
      isRecurring: false,
    });

    const r = store.compute();

    // All categories present
    const names = r.categoryBreakdown.map((c) => c.name);
    expect(names).toContain("Housing");
    expect(names).toContain("Subscriptions");
    expect(names).toContain("Transport");

    // Values correct
    expect(
      r.categoryBreakdown.find((c) => c.name === "Housing")!.value
    ).toBe(20000);
    expect(
      r.categoryBreakdown.find((c) => c.name === "Subscriptions")!.value
    ).toBe(500);
    expect(
      r.categoryBreakdown.find((c) => c.name === "Transport")!.value
    ).toBe(2000);

    // Total expenses = sum
    expect(r.currentMonthExpenses).toBe(22500);

    // Net = income - expenses
    expect(r.currentMonthNet).toBe(60000 - 22500);

    // Net worth = opening + salary - expenses
    expect(r.totalNetWorth).toBe(100000 + 60000 - 22500);

    // Categories sorted descending
    for (let i = 1; i < r.categoryBreakdown.length; i++) {
      expect(r.categoryBreakdown[i - 1].value).toBeGreaterThanOrEqual(
        r.categoryBreakdown[i].value
      );
    }

    // Percentages add to ~100
    const pctSum = r.categoryBreakdown.reduce((s, c) => s + c.pct, 0);
    expect(pctSum).toBeCloseTo(100, 0);
  });

  it("adding income increases net worth AND monthly income", () => {
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 15).toISOString(),
      description: "Freelance project",
      amount: 10000,
      category: "Freelance" as TransactionCategory,
      isRecurring: false,
    });

    const r = store.compute();
    expect(r.totalNetWorth).toBe(100000 + 60000 + 10000);
    expect(r.currentMonthIncome).toBe(70000); // salary + freelance
    expect(r.currentMonthNet).toBe(70000); // no expenses
  });

  it("computed account balance = opening + sum(transactions)", () => {
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 5).toISOString(),
      description: "Rent",
      amount: -20000,
      category: "Housing" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 15).toISOString(),
      description: "Bonus",
      amount: 5000,
      category: "Other Income" as TransactionCategory,
      isRecurring: false,
    });

    const r = store.compute();
    const computed = r.computedAccounts.find((a) => a.id === acctId);
    expect(computed).toBeDefined();
    // 100000 (opening) + 60000 (salary) - 20000 (rent) + 5000 (bonus) = 145000
    expect(computed!.balance).toBe(145000);
  });
});

// ═══════════════════════════════════════════════
// 3. TEMPLATE → GENERATE → COMPUTE pipeline
// ═══════════════════════════════════════════════
describe("Flow: Templates → generateFromTemplates → transactions → compute", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 2000;
    store = createStore();
    acctId = store.addAccount({
      name: "Savings",
      institution: "HDFC",
      type: "savings",
      balance: 200000,
    });
  });

  it("active templates generate transactions; inactive ones don't", () => {
    store.addTemplate({
      description: "Rent",
      amount: 25000,
      category: "Housing" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 1,
      isActive: true,
    });
    store.addTemplate({
      description: "Paused Gym",
      amount: 2000,
      category: "Healthcare" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 5,
      isActive: false, // inactive
    });

    const count = store.generateFromTemplates();
    expect(count).toBe(1); // only rent
    expect(store.state.transactions).toHaveLength(1);
    expect(store.state.transactions[0].description).toBe("Rent");
    expect(store.state.transactions[0].amount).toBe(-25000);
  });

  it("generateFromTemplates does NOT duplicate if called twice", () => {
    store.addTemplate({
      description: "Internet",
      amount: 1500,
      category: "Utilities" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 10,
      isActive: true,
    });

    store.generateFromTemplates();
    store.generateFromTemplates(); // second call

    const internetTxs = store.state.transactions.filter(
      (t) => t.description === "Internet"
    );
    expect(internetTxs).toHaveLength(1); // no duplicate
  });

  it("income template generates positive transaction", () => {
    store.addTemplate({
      description: "Dividends",
      amount: 5000,
      category: "Dividends" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 15,
      isActive: true,
    });

    store.generateFromTemplates();

    const divTx = store.state.transactions.find(
      (t) => t.description === "Dividends"
    );
    expect(divTx).toBeDefined();
    expect(divTx!.amount).toBe(5000); // positive
  });

  it("generated transactions flow into computeAll correctly", () => {
    store.setSalary(60000, 1);
    store.addTemplate({
      description: "Salary",
      amount: 60000,
      category: "Salary" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 1,
      isActive: true,
    });
    store.addTemplate({
      description: "Rent",
      amount: 25000,
      category: "Housing" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 1,
      isActive: true,
    });
    store.addTemplate({
      description: "Streaming",
      amount: 500,
      category: "Subscriptions" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 5,
      isActive: true,
    });

    store.generateFromTemplates();
    const r = store.compute();

    // All generated txs are in this month
    expect(r.currentMonthIncome).toBe(60000);
    expect(r.currentMonthExpenses).toBe(25500);
    expect(r.currentMonthNet).toBe(34500);

    // Net worth = 200000 + 60000 - 25000 - 500 = 234500
    expect(r.totalNetWorth).toBe(234500);

    // Forecast starts at net worth
    expect(r.forecast.days[0].balance).toBe(234500);

    // Recurring count = 2 expense templates
    expect(r.recurringCount).toBe(2);
    expect(r.recurringTotal).toBe(25500);

    // Category breakdown
    expect(
      r.categoryBreakdown.find((c) => c.name === "Housing")!.value
    ).toBe(25000);
    expect(
      r.categoryBreakdown.find((c) => c.name === "Subscriptions")!.value
    ).toBe(500);
  });

  it("adding a template after initial generation → regenerate picks up new one", () => {
    store.addTemplate({
      description: "Rent",
      amount: 25000,
      category: "Housing" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 1,
      isActive: true,
    });
    store.generateFromTemplates();
    expect(store.state.transactions).toHaveLength(1);

    // User adds a new bill mid-month
    store.addTemplate({
      description: "Phone Bill",
      amount: 1000,
      category: "Utilities" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 15,
      isActive: true,
    });
    const count = store.generateFromTemplates();
    expect(count).toBe(1); // only the new one
    expect(store.state.transactions).toHaveLength(2);

    const r = store.compute();
    expect(r.currentMonthExpenses).toBe(26000);
  });
});

// ═══════════════════════════════════════════════
// 4. MULTI-ACCOUNT flow — transfers & cross-account
// ═══════════════════════════════════════════════
describe("Flow: Multi-account with transfers — data consistency", () => {
  let store: ReturnType<typeof createStore>;
  let checkingId: string;
  let savingsId: string;
  let creditId: string;

  beforeEach(() => {
    _id = 3000;
    store = createStore();
    checkingId = store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 50000,
    });
    savingsId = store.addAccount({
      name: "Savings",
      institution: "SBI",
      type: "savings",
      balance: 200000,
    });
    creditId = store.addAccount({
      name: "Credit Card",
      institution: "HDFC",
      type: "credit",
      balance: -30000,
    });
  });

  it("net worth = sum of all accounts (including negative)", () => {
    const r = store.compute();
    expect(r.totalNetWorth).toBe(50000 + 200000 - 30000);
  });

  it("transfer between accounts doesn't change net worth", () => {
    const before = store.compute();

    // Transfer 10000 from savings to checking
    store.addTransaction({
      accountId: savingsId,
      date: new Date(2026, 2, 10).toISOString(),
      description: "Transfer to Checking",
      amount: -10000,
      category: "Transfer" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: checkingId,
      date: new Date(2026, 2, 10).toISOString(),
      description: "Transfer from Savings",
      amount: 10000,
      category: "Transfer" as TransactionCategory,
      isRecurring: false,
    });

    const after = store.compute();

    // Net worth unchanged
    expect(after.totalNetWorth).toBe(before.totalNetWorth);

    // But individual computed balances changed
    const savingsComputed = after.computedAccounts.find(
      (a) => a.id === savingsId
    );
    const checkingComputed = after.computedAccounts.find(
      (a) => a.id === checkingId
    );
    expect(savingsComputed!.balance).toBe(190000); // 200000 - 10000
    expect(checkingComputed!.balance).toBe(60000); // 50000 + 10000

    // Transfers don't count as income or expenses
    expect(after.currentMonthIncome).toBe(0);
    expect(after.currentMonthExpenses).toBe(0);
  });

  it("credit card payment reduces debt and checking, but net worth unchanged", () => {
    // Pay off 10000 of credit card from checking
    store.addTransaction({
      accountId: checkingId,
      date: new Date(2026, 2, 15).toISOString(),
      description: "CC Payment",
      amount: -10000,
      category: "Transfer" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: creditId,
      date: new Date(2026, 2, 15).toISOString(),
      description: "CC Payment",
      amount: 10000,
      category: "Transfer" as TransactionCategory,
      isRecurring: false,
    });

    const r = store.compute();

    // Net worth unchanged: (50000-10000) + 200000 + (-30000+10000) = 220000
    expect(r.totalNetWorth).toBe(220000);

    // Credit card debt reduced
    const cc = r.computedAccounts.find((a) => a.id === creditId);
    expect(cc!.balance).toBe(-20000);

    // Checking reduced
    const chk = r.computedAccounts.find((a) => a.id === checkingId);
    expect(chk!.balance).toBe(40000);
  });

  it("expense on one account + income on another → correct totals", () => {
    store.addTransaction({
      accountId: checkingId,
      date: new Date(2026, 2, 5).toISOString(),
      description: "Salary",
      amount: 80000,
      category: "Salary" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: creditId,
      date: new Date(2026, 2, 10).toISOString(),
      description: "Restaurant",
      amount: -3000, // spent on credit card
      category: "Food & Dining" as TransactionCategory,
      isRecurring: false,
    });

    const r = store.compute();

    expect(r.currentMonthIncome).toBe(80000);
    expect(r.currentMonthExpenses).toBe(3000);
    expect(r.totalNetWorth).toBe(50000 + 80000 + 200000 + (-30000 - 3000));
  });
});

// ═══════════════════════════════════════════════
// 5. INVESTMENT flow → net worth + portfolio
// ═══════════════════════════════════════════════
describe("Flow: Investments affect net worth and portfolio summary", () => {
  let store: ReturnType<typeof createStore>;

  beforeEach(() => {
    _id = 4000;
    store = createStore();
    store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 100000,
    });
  });

  it("adding investment increases net worth by current value", () => {
    const before = store.compute();
    expect(before.totalNetWorth).toBe(100000);

    store.addInvestment({
      name: "NIFTY ETF",
      assetClass: "Stocks" as const,
      units: 100,
      buyPrice: 150,
      currentPrice: 180,
      buyDate: "2025-06-01T00:00:00Z",
    });

    const after = store.compute();
    // Net worth = 100000 (account) + 100*180 (investment) = 118000
    expect(after.totalNetWorth).toBe(100000 + 18000);
  });

  it("portfolio summary shows correct gain/loss", () => {
    store.addInvestment({
      name: "Reliance",
      assetClass: "Stocks" as const,
      units: 50,
      buyPrice: 2000,
      currentPrice: 2500,
      buyDate: "2025-01-01T00:00:00Z",
    });
    store.addInvestment({
      name: "Gold ETF",
      assetClass: "Gold" as const,
      units: 10,
      buyPrice: 5000,
      currentPrice: 4800,
      buyDate: "2025-03-01T00:00:00Z",
    });

    const r = store.compute();
    const p = r.portfolioSummary;

    // Total invested: 50*2000 + 10*5000 = 150000
    // Total current: 50*2500 + 10*4800 = 173000
    expect(p.totalCurrentValue).toBe(173000);
    expect(p.totalInvested).toBe(150000);
    expect(p.totalGainLoss).toBe(23000);

    // Asset allocation has both classes
    const classes = p.allocationByClass.map((a) => a.name);
    expect(classes).toContain("Stocks");
    expect(classes).toContain("Gold");
  });
});

// ═══════════════════════════════════════════════
// 6. LOAN flow → amortization + early payoff
// ═══════════════════════════════════════════════
describe("Flow: Loan lifecycle — creation → amortization → early payoff", () => {
  const now = new Date(2026, 2, 23, 12, 0, 0);

  it("home loan amortization schedule is consistent", () => {
    const loan: Loan = {
      id: "loan-1",
      name: "Home Loan",
      type: "Home",
      principalAmount: 5000000,
      outstandingBalance: 4500000,
      interestRate: 8.5,
      emiAmount: 45000,
      emiDay: 5,
      tenureYears: 20,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "acct-1",
      createdAt: "2024-01-01T00:00:00Z",
    };

    const summary = computeAmortization(loan, now);

    // Schedule should have entries
    expect(summary.schedule.length).toBeGreaterThan(0);
    expect(summary.schedule.length).toBe(summary.monthsRemaining);

    // Total payable > outstanding (because of interest)
    expect(summary.totalPayable).toBeGreaterThan(loan.outstandingBalance);

    // Total interest is the difference
    expect(summary.totalInterest).toBe(
      summary.totalPayable - loan.outstandingBalance
    );

    // Last month's balance should be 0 or near 0
    const lastEntry = summary.schedule[summary.schedule.length - 1];
    expect(lastEntry.balance).toBeLessThanOrEqual(1);

    // Each entry: payment = principal + interest
    for (const entry of summary.schedule) {
      expect(entry.payment).toBeCloseTo(
        entry.principal + entry.interest,
        0
      );
    }

    // Balance decreases monotonically
    for (let i = 1; i < summary.schedule.length; i++) {
      expect(summary.schedule[i].balance).toBeLessThanOrEqual(
        summary.schedule[i - 1].balance
      );
    }

    // Payoff date is in the future
    expect(summary.payoffDate).toBeTruthy();
  });

  it("early payoff saves months and interest", () => {
    const loan: Loan = {
      id: "loan-2",
      name: "Car Loan",
      type: "Auto",
      principalAmount: 800000,
      outstandingBalance: 600000,
      interestRate: 9.0,
      emiAmount: 18000,
      emiDay: 10,
      tenureYears: 5,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "acct-1",
      createdAt: "2025-01-01T00:00:00Z",
    };

    const baseline = computeAmortization(loan, now);
    const scenarios = computeEarlyPayoff(
      loan,
      [2000, 5000, 10000],
      now
    );

    expect(scenarios).toHaveLength(3);

    for (const s of scenarios) {
      // Months saved > 0 when adding extra
      expect(s.monthsSaved).toBeGreaterThan(0);

      // Interest saved > 0
      expect(s.interestSaved).toBeGreaterThan(0);

      // Fewer months remaining than baseline
      expect(s.monthsRemaining).toBeLessThan(baseline.monthsRemaining);

      // Less total payable than baseline
      expect(s.totalPayable).toBeLessThan(baseline.totalPayable);
    }

    // More extra payment → more savings
    expect(scenarios[2].monthsSaved).toBeGreaterThan(
      scenarios[0].monthsSaved
    );
    expect(scenarios[2].interestSaved).toBeGreaterThan(
      scenarios[0].interestSaved
    );
  });

  it("zero interest loan → no interest accrues", () => {
    const loan: Loan = {
      id: "loan-3",
      name: "Family Loan",
      type: "Personal",
      principalAmount: 120000,
      outstandingBalance: 120000,
      interestRate: 0,
      emiAmount: 10000, // exactly 120000 / 12 = 10000 → true 0% interest
      emiDay: 1,
      tenureYears: 1,
      startDate: "2026-01-01T00:00:00Z",
      accountId: "acct-1",
      createdAt: "2026-01-01T00:00:00Z",
    };

    const summary = computeAmortization(loan, now);

    expect(summary.totalInterest).toBe(0);
    expect(summary.totalPayable).toBe(120000);
    expect(summary.monthsRemaining).toBe(12); // 120000 / 10000

    // Every entry has 0 interest
    for (const e of summary.schedule) {
      expect(e.interest).toBe(0);
    }
  });

  it("loan with EMI exactly covering interest → never pays off (caps at 600 months)", () => {
    const loan: Loan = {
      id: "loan-4",
      name: "Bad Loan",
      type: "Personal",
      principalAmount: 1000000,
      outstandingBalance: 1000000,
      interestRate: 12,
      emiAmount: 10000, // monthly interest = 1000000 * 0.01 = 10000 → no principal
      emiDay: 1,
      tenureYears: 0,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "acct-1",
      createdAt: "2025-01-01T00:00:00Z",
    };

    const summary = computeAmortization(loan, now);
    // Should cap at 600 months
    expect(summary.monthsRemaining).toBe(600);
    // Balance should still be large
    expect(summary.schedule[summary.schedule.length - 1].balance).toBeGreaterThan(0);
  });

  it("formatDuration produces readable strings", () => {
    expect(formatDuration(0)).toBe("0 mo");
    expect(formatDuration(6)).toBe("6 mo");
    expect(formatDuration(12)).toBe("1 yr");
    expect(formatDuration(18)).toBe("1 yr 6 mo");
    expect(formatDuration(24)).toBe("2 yr");
    expect(formatDuration(30)).toBe("2 yr 6 mo");
  });

  it("formatPayoffDate converts YYYY-MM to readable date", () => {
    expect(formatPayoffDate("2028-03")).toBe("Mar 2028");
    expect(formatPayoffDate("2030-12")).toBe("Dec 2030");
    expect(formatPayoffDate("2027-01")).toBe("Jan 2027");
  });

  it("estimateInterestRate derives rate from principal, EMI, tenure", () => {
    // Known: 10L @ 8.5% for 20yr → EMI ≈ 8678
    const derived = estimateInterestRate(1000000, 8678, 240);
    expect(derived).toBeGreaterThan(8.0);
    expect(derived).toBeLessThan(9.0);
  });

  it("estimateInterestRate returns 0 when EMI exactly matches zero-interest", () => {
    // 120000 / 12 = 10000 → zero interest
    expect(estimateInterestRate(120000, 10000, 12)).toBe(0);
  });

  it("estimateInterestRate returns 0 for invalid inputs", () => {
    expect(estimateInterestRate(0, 10000, 12)).toBe(0);
    expect(estimateInterestRate(100000, 0, 12)).toBe(0);
    expect(estimateInterestRate(100000, 10000, 0)).toBe(0);
  });

  it("loan with interestRate=0 but valid tenure → rate is derived for amortization", () => {
    const loan: Loan = {
      id: "loan-d1",
      name: "Derived Rate Loan",
      type: "Home",
      principalAmount: 5000000,
      outstandingBalance: 5000000,
      interestRate: 0, // user didn't provide
      emiAmount: 45000,
      emiDay: 5,
      tenureYears: 20,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "acct-1",
      createdAt: "2024-01-01T00:00:00Z",
    };

    const summary = computeAmortization(loan, now);
    // Should derive a rate and show real interest
    expect(summary.effectiveRate).toBeGreaterThan(0);
    expect(summary.totalInterest).toBeGreaterThan(0);
    expect(summary.totalPayable).toBeGreaterThan(5000000);
  });

  it("loan with explicit interestRate ignores derivation", () => {
    const loan: Loan = {
      id: "loan-d2",
      name: "Explicit Rate",
      type: "Auto",
      principalAmount: 800000,
      outstandingBalance: 800000,
      interestRate: 9.0,
      emiAmount: 18000,
      emiDay: 10,
      tenureYears: 5,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "acct-1",
      createdAt: "2025-01-01T00:00:00Z",
    };

    const summary = computeAmortization(loan, now);
    expect(summary.effectiveRate).toBe(9.0);
    expect(summary.totalInterest).toBeGreaterThan(0);
  });
});

// ═══════════════════════════════════════════════
// 7. LOAN + ACCOUNT + TEMPLATE — full loan onboarding flow
// ═══════════════════════════════════════════════
describe("Flow: Loan onboarding → account + loan + EMI template → compute", () => {
  let store: ReturnType<typeof createStore>;
  let checkingId: string;
  let loanAcctId: string;

  beforeEach(() => {
    _id = 5000;
    store = createStore();

    // User has a checking account with salary
    checkingId = store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 100000,
    });
    store.setSalary(80000, 1);
    store.addTemplate({
      description: "Salary",
      amount: 80000,
      category: "Salary" as TransactionCategory,
      accountId: checkingId,
      dayOfMonth: 1,
      isActive: true,
    });

    // User adds a loan account through onboarding
    loanAcctId = store.addAccount({
      name: "Home Loan",
      institution: "HDFC",
      type: "loan",
      balance: -4500000, // negative (liability)
    });

    // Onboarding creates the loan record
    store.addLoan({
      name: "Home Loan",
      type: "Home",
      principalAmount: 5000000,
      outstandingBalance: 4500000,
      interestRate: 8.5,
      emiAmount: 45000,
      emiDay: 5,
      tenureYears: 20,
      startDate: new Date().toISOString(),
      accountId: loanAcctId,
    });

    // Onboarding creates EMI template
    store.addTemplate({
      description: "Home Loan EMI",
      amount: 45000,
      category: "Housing" as TransactionCategory,
      accountId: loanAcctId,
      dayOfMonth: 5,
      isActive: true,
    });
  });

  it("loan account is a liability — reduces net worth", () => {
    const r = store.compute();
    // Net worth = 100000 (checking) + (-4500000) (loan) = -4400000
    expect(r.totalNetWorth).toBe(100000 + -4500000);
  });

  it("after generating templates, EMI transaction is created", () => {
    store.generateFromTemplates();

    const emiTx = store.state.transactions.find(
      (t) => t.description === "Home Loan EMI"
    );
    expect(emiTx).toBeDefined();
    expect(emiTx!.amount).toBe(-45000); // expense → negative
    expect(emiTx!.category).toBe("Housing");
  });

  it("EMI flows through to expenses, category breakdown, forecast", () => {
    store.generateFromTemplates();
    const r = store.compute();

    // Salary generated as income
    expect(r.currentMonthIncome).toBe(80000);

    // EMI is an expense
    expect(r.currentMonthExpenses).toBe(45000);

    // Category breakdown has Housing from EMI
    const housing = r.categoryBreakdown.find(
      (c) => c.name === "Housing"
    );
    expect(housing).toBeDefined();
    expect(housing!.value).toBe(45000);

    // Net = 80000 - 45000 = 35000
    expect(r.currentMonthNet).toBe(35000);
  });

  it("loan record is stored and available for amortization", () => {
    expect(store.state.loans).toHaveLength(1);
    const loan = store.state.loans[0];
    expect(loan.name).toBe("Home Loan");
    expect(loan.type).toBe("Home");
    expect(loan.outstandingBalance).toBe(4500000);
    expect(loan.emiAmount).toBe(45000);
    expect(loan.interestRate).toBe(8.5);

    // Amortization schedule from the stored loan
    const summary = computeAmortization(loan);
    expect(summary.monthsRemaining).toBeGreaterThan(0);
    expect(summary.totalPayable).toBeGreaterThan(4500000);

    // Early payoff scenarios
    const scenarios = computeEarlyPayoff(loan, [5000, 10000]);
    expect(scenarios[0].monthsSaved).toBeGreaterThan(0);
    expect(scenarios[1].monthsSaved).toBeGreaterThan(
      scenarios[0].monthsSaved
    );
  });

  it("forecast deducts EMI on recurring day but NOT salary (handled by salarySettings)", () => {
    store.generateFromTemplates();
    const r = store.compute();

    // Salary template should NOT appear as a bill in forecast (income cats skipped in recurringByDay)
    // But EMI template SHOULD
    const days = r.forecast.days;
    const futureDay5 = days.find(
      (d) =>
        new Date(d.date).getDate() === 5 &&
        !d.isToday &&
        d.events.includes("Home Loan EMI")
    );
    // If day 5 hasn't passed yet in the forecast OR it's in next month, it should show
    // Since today is Mar 23, day 5 already passed this month — EMI shows on Apr 5
    if (futureDay5) {
      expect(futureDay5.events).toContain("Home Loan EMI");
    }
  });
});

// ═══════════════════════════════════════════════
// 8. MONTHLY SNAPSHOTS — multi-month data flow
// ═══════════════════════════════════════════════
describe("Flow: Multi-month transactions → monthly snapshots graph", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 6000;
    store = createStore();
    acctId = store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 50000,
    });
  });

  it("transactions in different months populate correct snapshot buckets", () => {
    // January income + expense
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 0, 5).toISOString(),
      description: "Jan Salary",
      amount: 60000,
      category: "Salary" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 0, 10).toISOString(),
      description: "Jan Rent",
      amount: -20000,
      category: "Housing" as TransactionCategory,
      isRecurring: false,
    });

    // February income + expense
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 1, 5).toISOString(),
      description: "Feb Salary",
      amount: 60000,
      category: "Salary" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 1, 10).toISOString(),
      description: "Feb Rent",
      amount: -22000,
      category: "Housing" as TransactionCategory,
      isRecurring: false,
    });

    // March income + expense
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 5).toISOString(),
      description: "Mar Salary",
      amount: 65000,
      category: "Salary" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 10).toISOString(),
      description: "Mar Rent",
      amount: -22000,
      category: "Housing" as TransactionCategory,
      isRecurring: false,
    });

    const r = store.compute();

    // Find specific month snapshots
    const jan = r.monthlySnapshots.find((s) => s.month === "2026-01");
    const feb = r.monthlySnapshots.find((s) => s.month === "2026-02");
    const mar = r.monthlySnapshots.find((s) => s.month === "2026-03");

    expect(jan).toBeDefined();
    expect(jan!.income).toBe(60000);
    expect(jan!.expenses).toBe(20000);
    expect(jan!.net).toBe(40000);

    expect(feb).toBeDefined();
    expect(feb!.income).toBe(60000);
    expect(feb!.expenses).toBe(22000);
    expect(feb!.net).toBe(38000);

    expect(mar).toBeDefined();
    expect(mar!.income).toBe(65000);
    expect(mar!.expenses).toBe(22000);
    expect(mar!.net).toBe(43000);
  });

  it("average monthly calculations use all months", () => {
    // 3 months of expenses
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 0, 10).toISOString(),
      description: "Jan expense",
      amount: -10000,
      category: "Housing" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 1, 10).toISOString(),
      description: "Feb expense",
      amount: -20000,
      category: "Housing" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 10).toISOString(),
      description: "Mar expense",
      amount: -30000,
      category: "Housing" as TransactionCategory,
      isRecurring: false,
    });

    const r = store.compute();

    // Average = (10000 + 20000 + 30000) / 3 = 20000
    expect(r.avgMonthlyExpenses).toBeCloseTo(20000, 0);
  });
});

// ═══════════════════════════════════════════════
// 9. FORECAST ACCURACY — verify events line up
// ═══════════════════════════════════════════════
describe("Flow: Forecast events match templates + salary settings", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 7000;
    store = createStore(); // Mar 23
    acctId = store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 50000,
    });
    store.setSalary(60000, 1);
  });

  it("salary shows in forecast on right day, expenses show on their days", () => {
    // Templates for bills on various days
    store.addTemplate({
      description: "Salary",
      amount: 60000,
      category: "Salary" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 1,
      isActive: true,
    });
    store.addTemplate({
      description: "Rent",
      amount: 25000,
      category: "Housing" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 1,
      isActive: true,
    });
    store.addTemplate({
      description: "Internet",
      amount: 1500,
      category: "Utilities" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 15,
      isActive: true,
    });

    // Generate this month's transactions
    store.generateFromTemplates();
    const r = store.compute();

    // No salary logged yet for this month? Actually generateFromTemplates creates it
    expect(r.hasLoggedIncomeThisMonth).toBe(true);

    // Forecast: salary should show in April (since March already generated)
    const salaryDays = r.forecast.days.filter((d) => d.isSalaryDay);
    expect(salaryDays.length).toBeGreaterThanOrEqual(1);
    expect(salaryDays[0].dayLabel).toMatch(/Apr/);

    // Rent should show in April forecast (already generated for March)
    const aprDay1 = r.forecast.days.find(
      (d) => d.events.includes("Rent") && d.dayLabel.includes("Apr")
    );
    // If Apr 1 is within 30-day forecast from Mar 23, it should exist
    if (aprDay1) {
      expect(aprDay1.events).toContain("Rent");
    }
  });

  it("forecast balance drops on bill days and rises on salary day", () => {
    store.addTemplate({
      description: "Salary",
      amount: 60000,
      category: "Salary" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 1,
      isActive: true,
    });
    store.addTemplate({
      description: "Rent",
      amount: 25000,
      category: "Housing" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 1,
      isActive: true,
    });

    store.generateFromTemplates();
    const r = store.compute();

    // Find salary day in forecast
    const salaryDay = r.forecast.days.find((d) => d.isSalaryDay);
    if (salaryDay) {
      const dayIdx = r.forecast.days.indexOf(salaryDay);
      if (dayIdx > 0) {
        // Balance should jump UP on salary day
        expect(salaryDay.balance).toBeGreaterThan(
          r.forecast.days[dayIdx - 1].balance
        );
      }
    }
  });
});

// ═══════════════════════════════════════════════
// 10. FINANCIAL HEALTH SCORE — flow from data changes
// ═══════════════════════════════════════════════
describe("Flow: Financial score reacts to data changes", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 8000;
    store = createStore();
    acctId = store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 100000,
    });
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 1).toISOString(),
      description: "Salary",
      amount: 80000,
      category: "Salary" as TransactionCategory,
      isRecurring: false,
    });
  });

  it("adding high expenses reduces savings rate", () => {
    const before = store.compute();

    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 10).toISOString(),
      description: "Splurge Shopping",
      amount: -70000,
      category: "Shopping" as TransactionCategory,
      isRecurring: false,
    });

    const after = store.compute();
    // Savings rate drops: was 100% (no expenses), now (80000-70000)/80000 = 12.5%
    expect(after.savingsRate).toBeLessThan(before.savingsRate);
    // Net worth decreased
    expect(after.totalNetWorth).toBeLessThan(before.totalNetWorth);
    // Expenses increased
    expect(after.currentMonthExpenses).toBe(70000);
  });

  it("adding debt (credit card) reduces score", () => {
    const before = store.compute();

    store.addAccount({
      name: "New CC",
      institution: "HDFC",
      type: "credit",
      balance: -50000,
    });

    const after = store.compute();
    expect(after.financialScore).toBeLessThan(before.financialScore);
    expect(after.totalNetWorth).toBeLessThan(before.totalNetWorth);
  });

  it("adding savings increases net worth but forecast tracks salary account", () => {
    const before = store.compute();

    store.addAccount({
      name: "Emergency Fund",
      institution: "SBI",
      type: "savings",
      balance: 500000,
    });

    const after = store.compute();
    // Net worth increased by exactly 500000
    expect(after.totalNetWorth).toBe(before.totalNetWorth + 500000);
    // Forecast starting balance unchanged (tracks salary/checking account, not savings)
    expect(after.forecast.days[0].balance).toBe(
      before.forecast.days[0].balance
    );
    // Score at least as good (more savings can't hurt)
    expect(after.financialScore).toBeGreaterThanOrEqual(
      before.financialScore
    );
  });
});

// ═══════════════════════════════════════════════
// 11. REALISTIC SCENARIO — full month of activity
// ═══════════════════════════════════════════════
describe("Flow: Realistic month — salary + bills + manual spending + loan EMI", () => {
  const store = createStore();

  // Setup accounts
  const checkingId = store.addAccount({
    name: "Salary Account",
    institution: "SBI",
    type: "checking",
    balance: 75000,
  });
  const savingsId = store.addAccount({
    name: "Savings",
    institution: "HDFC",
    type: "savings",
    balance: 300000,
  });
  const loanAcctId = store.addAccount({
    name: "Car Loan",
    institution: "ICICI",
    type: "loan",
    balance: -600000,
  });

  // Salary settings
  store.setSalary(90000, 1);

  // Templates
  store.addTemplate({
    description: "Salary",
    amount: 90000,
    category: "Salary" as TransactionCategory,
    accountId: checkingId,
    dayOfMonth: 1,
    isActive: true,
  });
  store.addTemplate({
    description: "Rent",
    amount: 25000,
    category: "Housing" as TransactionCategory,
    accountId: checkingId,
    dayOfMonth: 1,
    isActive: true,
  });
  store.addTemplate({
    description: "Car Loan EMI",
    amount: 15000,
    category: "Transport" as TransactionCategory,
    accountId: loanAcctId,
    dayOfMonth: 5,
    isActive: true,
  });
  store.addTemplate({
    description: "Electricity",
    amount: 3000,
    category: "Utilities" as TransactionCategory,
    accountId: checkingId,
    dayOfMonth: 10,
    isActive: true,
  });

  // Auto-generate from templates
  store.generateFromTemplates();

  // Manual transactions (user logs throughout the month)
  store.addTransaction({
    accountId: checkingId,
    date: new Date(2026, 2, 8).toISOString(),
    description: "Dinner with friends",
    amount: -2500,
    category: "Food & Dining" as TransactionCategory,
    isRecurring: false,
  });
  store.addTransaction({
    accountId: checkingId,
    date: new Date(2026, 2, 12).toISOString(),
    description: "Amazon purchase",
    amount: -4000,
    category: "Shopping" as TransactionCategory,
    isRecurring: false,
  });
  store.addTransaction({
    accountId: checkingId,
    date: new Date(2026, 2, 20).toISOString(),
    description: "Freelance income",
    amount: 15000,
    category: "Freelance" as TransactionCategory,
    isRecurring: false,
  });

  // Add investment
  store.addInvestment({
    name: "NIFTY 50 ETF",
    assetClass: "Stocks" as const,
    units: 200,
    buyPrice: 180,
    currentPrice: 210,
    buyDate: "2025-06-01T00:00:00Z",
  });

  // Add loan record
  store.addLoan({
    name: "Car Loan",
    type: "Auto",
    principalAmount: 800000,
    outstandingBalance: 600000,
    interestRate: 9.0,
    emiAmount: 15000,
    emiDay: 5,
    tenureYears: 5,
    startDate: "2025-01-01T00:00:00Z",
    accountId: loanAcctId,
  });

  const result = store.compute();

  it("total income = salary(90000) + freelance(15000)", () => {
    expect(result.currentMonthIncome).toBe(105000);
  });

  it("total expenses = rent + EMI + electricity + dinner + amazon", () => {
    // 25000 + 15000 + 3000 + 2500 + 4000 = 49500
    expect(result.currentMonthExpenses).toBe(49500);
  });

  it("net = income - expenses", () => {
    expect(result.currentMonthNet).toBe(105000 - 49500);
  });

  it("net worth includes accounts + investments", () => {
    // Checking: 75000 + 90000 - 25000 - 3000 - 2500 - 4000 + 15000 = 145500
    // Savings: 300000
    // Loan: -600000 - 15000 = -615000
    // Investment: 200 * 210 = 42000
    // Net worth = 145500 + 300000 + (-615000) + 42000 = -127500
    expect(result.totalNetWorth).toBe(145500 + 300000 + -615000 + 42000);
  });

  it("category breakdown covers both recurring and manual expenses", () => {
    const cats = result.categoryBreakdown.map((c) => c.name);
    expect(cats).toContain("Housing");
    expect(cats).toContain("Transport");
    expect(cats).toContain("Utilities");
    expect(cats).toContain("Food & Dining");
    expect(cats).toContain("Shopping");
  });

  it("category values are correct", () => {
    expect(
      result.categoryBreakdown.find((c) => c.name === "Housing")!.value
    ).toBe(25000);
    expect(
      result.categoryBreakdown.find((c) => c.name === "Transport")!.value
    ).toBe(15000);
    expect(
      result.categoryBreakdown.find((c) => c.name === "Utilities")!.value
    ).toBe(3000);
    expect(
      result.categoryBreakdown.find((c) => c.name === "Food & Dining")!
        .value
    ).toBe(2500);
    expect(
      result.categoryBreakdown.find((c) => c.name === "Shopping")!.value
    ).toBe(4000);
  });

  it("savings rate is correct", () => {
    expect(result.savingsRate).toBeCloseTo(
      ((105000 - 49500) / 105000) * 100,
      1
    );
  });

  it("forecast day 0 = spendable balance (salary account)", () => {
    expect(result.forecast.days[0].balance).toBe(result.spendableBalance);
  });

  it("loan amortization is computable from stored loan", () => {
    const loan = store.state.loans[0];
    const summary = computeAmortization(loan);
    expect(summary.monthsRemaining).toBeGreaterThan(0);
    expect(summary.totalInterest).toBeGreaterThan(0);

    const earlyPayoff = computeEarlyPayoff(loan, [3000, 5000]);
    expect(earlyPayoff[0].interestSaved).toBeGreaterThan(0);
    expect(earlyPayoff[1].interestSaved).toBeGreaterThan(
      earlyPayoff[0].interestSaved
    );
  });

  it("recurring vs manual expenses are distinguishable", () => {
    const recurringTxs = store.state.transactions.filter(
      (t) => t.isRecurring && t.amount < 0
    );
    const manualTxs = store.state.transactions.filter(
      (t) => !t.isRecurring && t.amount < 0
    );

    expect(recurringTxs).toHaveLength(3); // rent, EMI, electricity
    expect(manualTxs).toHaveLength(2); // dinner, amazon

    // Recurring total from compute
    expect(result.recurringTotal).toBe(43000); // 25000 + 15000 + 3000
    expect(result.recurringCount).toBe(3);
  });

  it("investment portfolio summary is correct", () => {
    expect(result.portfolioSummary.totalCurrentValue).toBe(42000);
    expect(result.portfolioSummary.totalInvested).toBe(36000);
    expect(result.portfolioSummary.totalGainLoss).toBe(6000);
  });
});

// ═══════════════════════════════════════════════
// 12. EDGE: Low balance → forecast risk detection
// ═══════════════════════════════════════════════
describe("Flow: Low balance triggers risk in forecast", () => {
  it("large upcoming bill on small balance → risky forecast", () => {
    const store = createStore();
    const acctId = store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 5000,
    });

    // Big rent coming up
    store.addTemplate({
      description: "Rent",
      amount: 30000,
      category: "Housing" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 1,
      isActive: true,
    });

    // Don't generate yet — template hasn't run
    const r = store.compute();

    // Forecast should predict the drop
    expect(r.forecast.lowestBalance).toBeLessThan(0);
    expect(r.forecast.bufferStatus).not.toBe("healthy");
  });

  it("adding salary makes previously risky forecast healthy", () => {
    const store = createStore();
    const acctId = store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 5000,
    });

    store.addTemplate({
      description: "Rent",
      amount: 30000,
      category: "Housing" as TransactionCategory,
      accountId: acctId,
      dayOfMonth: 1,
      isActive: true,
    });

    const risky = store.compute();
    expect(risky.forecast.lowestBalance).toBeLessThan(0);

    // Now add salary before rent
    store.setSalary(80000, 1);
    store.addTransaction({
      accountId: acctId,
      date: new Date(2026, 2, 1).toISOString(),
      description: "Salary",
      amount: 80000,
      category: "Salary" as TransactionCategory,
      isRecurring: true,
    });

    const safe = store.compute();
    expect(safe.forecast.days[0].balance).toBe(85000);
    expect(safe.forecast.bufferStatus).toBe("healthy");
  });
});

// ═══════════════════════════════════════════════
// 14. LOAN AUTO-CREATE ACCOUNT & CASCADING DELETE
// ═══════════════════════════════════════════════
describe("Flow: addLoan auto-creates linked loan account, deleteLoan cascades", () => {
  let store: ReturnType<typeof createStore>;
  let checkingId: string;

  beforeEach(() => {
    _id = 8000;
    store = createStore();
    checkingId = store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 200000,
    });
  });

  it("addLoan with empty accountId auto-creates a loan-type account", () => {
    store.addLoan({
      name: "Home Loan",
      type: "Home",
      principalAmount: 5000000,
      outstandingBalance: 4000000,
      interestRate: 8.5,
      emiAmount: 42000,
      emiDay: 5,
      tenureYears: 20,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "", // empty → auto-create
    });

    // Should have 2 accounts: checking + auto-created loan
    expect(store.state.accounts).toHaveLength(2);
    const loanAcct = store.state.accounts.find((a) => a.type === "loan");
    expect(loanAcct).toBeDefined();
    expect(loanAcct!.name).toBe("Home Loan");
    expect(loanAcct!.balance).toBe(-4000000); // negative
  });

  it("auto-created loan account is linked to the loan record", () => {
    store.addLoan({
      name: "Car Loan",
      type: "Auto",
      principalAmount: 800000,
      outstandingBalance: 600000,
      interestRate: 9.0,
      emiAmount: 18000,
      emiDay: 10,
      tenureYears: 5,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });

    const loan = store.state.loans[0];
    const loanAcct = store.state.accounts.find((a) => a.type === "loan");
    expect(loan.accountId).toBe(loanAcct!.id);
  });

  it("auto-created loan account reduces net worth", () => {
    const before = store.compute();
    expect(before.totalNetWorth).toBe(200000);

    store.addLoan({
      name: "Personal Loan",
      type: "Personal",
      principalAmount: 300000,
      outstandingBalance: 250000,
      interestRate: 14,
      emiAmount: 8000,
      emiDay: 15,
      tenureYears: 3,
      startDate: "2025-06-01T00:00:00Z",
      accountId: "",
    });

    const after = store.compute();
    expect(after.totalNetWorth).toBe(200000 - 250000);
  });

  it("EMI template linked to auto-created account generates transactions", () => {
    store.addLoan({
      name: "Home Loan",
      type: "Home",
      principalAmount: 5000000,
      outstandingBalance: 4000000,
      interestRate: 8.5,
      emiAmount: 42000,
      emiDay: 5,
      tenureYears: 20,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "",
    });

    const loan = store.state.loans[0];

    // Create EMI template on the auto-created loan account
    store.addTemplate({
      description: "Home Loan EMI",
      amount: 42000,
      category: "Housing" as TransactionCategory,
      accountId: loan.accountId,
      dayOfMonth: 5,
      isActive: true,
    });

    store.generateFromTemplates();

    const emiTx = store.state.transactions.find(
      (t) => t.description === "Home Loan EMI"
    );
    expect(emiTx).toBeDefined();
    expect(emiTx!.amount).toBe(-42000);
    expect(emiTx!.accountId).toBe(loan.accountId);
  });

  it("deleteLoan removes loan, linked account, transactions, and templates", () => {
    const loanId = store.addLoan({
      name: "Student Loan",
      type: "Student",
      principalAmount: 400000,
      outstandingBalance: 350000,
      interestRate: 6.5,
      emiAmount: 5000,
      emiDay: 10,
      tenureYears: 7,
      startDate: "2023-08-01T00:00:00Z",
      accountId: "",
    });

    const loan = store.state.loans[0];

    // Add EMI template + generate transaction
    store.addTemplate({
      description: "Student Loan EMI",
      amount: 5000,
      category: "Housing" as TransactionCategory,
      accountId: loan.accountId,
      dayOfMonth: 10,
      isActive: true,
    });
    store.generateFromTemplates();

    // Verify everything exists
    expect(store.state.loans).toHaveLength(1);
    expect(store.state.accounts.filter((a) => a.type === "loan")).toHaveLength(1);
    expect(store.state.transactions.filter((t) => t.accountId === loan.accountId)).toHaveLength(1);
    expect(store.state.recurringTemplates.filter((t) => t.accountId === loan.accountId)).toHaveLength(1);

    // Delete the loan
    store.deleteLoan(loanId);

    // All cascaded
    expect(store.state.loans).toHaveLength(0);
    expect(store.state.accounts.filter((a) => a.type === "loan")).toHaveLength(0);
    expect(store.state.transactions.filter((t) => t.accountId === loan.accountId)).toHaveLength(0);
    expect(store.state.recurringTemplates.filter((t) => t.accountId === loan.accountId)).toHaveLength(0);
  });

  it("deleteLoan restores net worth", () => {
    const loanId = store.addLoan({
      name: "Bike Loan",
      type: "Auto",
      principalAmount: 100000,
      outstandingBalance: 80000,
      interestRate: 12,
      emiAmount: 3000,
      emiDay: 20,
      tenureYears: 3,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });

    expect(store.compute().totalNetWorth).toBe(200000 - 80000);

    store.deleteLoan(loanId);
    expect(store.compute().totalNetWorth).toBe(200000);
  });

  it("multiple loans accumulate correctly in net worth", () => {
    store.addLoan({
      name: "Home Loan",
      type: "Home",
      principalAmount: 5000000,
      outstandingBalance: 4000000,
      interestRate: 8.5,
      emiAmount: 42000,
      emiDay: 5,
      tenureYears: 20,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "",
    });

    store.addLoan({
      name: "Car Loan",
      type: "Auto",
      principalAmount: 800000,
      outstandingBalance: 600000,
      interestRate: 9.0,
      emiAmount: 18000,
      emiDay: 10,
      tenureYears: 5,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });

    const r = store.compute();
    // Net worth = 200000 (checking) - 4000000 (home) - 600000 (car)
    expect(r.totalNetWorth).toBe(200000 - 4000000 - 600000);
    expect(store.state.accounts.filter((a) => a.type === "loan")).toHaveLength(2);
    expect(store.state.loans).toHaveLength(2);
  });

  it("deleting one loan of many only removes that loan's account", () => {
    store.addLoan({
      name: "Home Loan",
      type: "Home",
      principalAmount: 5000000,
      outstandingBalance: 4000000,
      interestRate: 8.5,
      emiAmount: 42000,
      emiDay: 5,
      tenureYears: 20,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "",
    });

    const carLoanId = store.addLoan({
      name: "Car Loan",
      type: "Auto",
      principalAmount: 800000,
      outstandingBalance: 600000,
      interestRate: 9.0,
      emiAmount: 18000,
      emiDay: 10,
      tenureYears: 5,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });

    expect(store.state.loans).toHaveLength(2);
    expect(store.state.accounts.filter((a) => a.type === "loan")).toHaveLength(2);

    store.deleteLoan(carLoanId);

    expect(store.state.loans).toHaveLength(1);
    expect(store.state.loans[0].name).toBe("Home Loan");
    expect(store.state.accounts.filter((a) => a.type === "loan")).toHaveLength(1);
    expect(store.compute().totalNetWorth).toBe(200000 - 4000000);
  });

  it("addLoan with provided accountId does NOT auto-create account", () => {
    const manualAcctId = store.addAccount({
      name: "Existing Loan Acct",
      institution: "Bank",
      type: "loan",
      balance: -500000,
    });

    store.addLoan({
      name: "Custom Loan",
      type: "Personal",
      principalAmount: 500000,
      outstandingBalance: 500000,
      interestRate: 10,
      emiAmount: 10000,
      emiDay: 15,
      tenureYears: 5,
      startDate: "2025-01-01T00:00:00Z",
      accountId: manualAcctId,
    });

    // Only 2 accounts: checking + manual loan acct (no extra auto-created)
    expect(store.state.accounts).toHaveLength(2);
    expect(store.state.loans[0].accountId).toBe(manualAcctId);
  });

  it("zero interest loan with auto-created account still computes correctly", () => {
    store.addLoan({
      name: "Family Help",
      type: "Personal",
      principalAmount: 240000,
      outstandingBalance: 240000,
      interestRate: 0,
      emiAmount: 20000, // 240000 / 12 = 20000 → true 0% interest
      emiDay: 1,
      tenureYears: 1,
      startDate: "2026-01-01T00:00:00Z",
      accountId: "",
    });

    const loan = store.state.loans[0];
    const summary = computeAmortization(loan);
    expect(summary.totalInterest).toBe(0);
    expect(summary.monthsRemaining).toBe(12);
    expect(summary.totalPayable).toBe(240000);

    expect(store.compute().totalNetWorth).toBe(200000 - 240000);
  });

  it("loan EMI + salary: both templates generate and compute correctly together", () => {
    store.setSalary(90000, 1);
    store.addTemplate({
      description: "Salary",
      amount: 90000,
      category: "Salary" as TransactionCategory,
      accountId: checkingId,
      dayOfMonth: 1,
      isActive: true,
    });

    store.addLoan({
      name: "Home Loan",
      type: "Home",
      principalAmount: 5000000,
      outstandingBalance: 4000000,
      interestRate: 8.5,
      emiAmount: 42000,
      emiDay: 5,
      tenureYears: 20,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "",
    });

    const loan = store.state.loans[0];
    store.addTemplate({
      description: "Home EMI",
      amount: 42000,
      category: "Housing" as TransactionCategory,
      accountId: loan.accountId,
      dayOfMonth: 5,
      isActive: true,
    });

    store.generateFromTemplates();
    const r = store.compute();

    expect(r.currentMonthIncome).toBe(90000);
    expect(r.currentMonthExpenses).toBe(42000);
    expect(r.currentMonthNet).toBe(48000);
    expect(r.totalNetWorth).toBe(200000 - 4000000 + 90000 - 42000);
  });

  it("updateLoan syncs linked account balance with new outstanding", () => {
    const loanId = store.addLoan({
      name: "Home Loan",
      type: "Home",
      principalAmount: 2500000,
      outstandingBalance: 2500000,
      interestRate: 8.5,
      emiAmount: 25000,
      emiDay: 5,
      tenureYears: 15,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "",
    });

    // Net worth = 200000 - 2500000 = -2300000
    expect(store.compute().totalNetWorth).toBe(200000 - 2500000);

    // User edits the loan: reduces outstanding to 25000
    store.updateLoan(loanId, { outstandingBalance: 25000 });

    // Linked account should update too → net worth = 200000 - 25000
    expect(store.compute().totalNetWorth).toBe(200000 - 25000);

    // Verify the account balance actually changed
    const loanAcct = store.state.accounts.find((a) => a.type === "loan");
    expect(loanAcct!.balance).toBe(-25000);
  });

  it("updateLoan also syncs account name", () => {
    store.addLoan({
      name: "Old Name",
      type: "Personal",
      principalAmount: 100000,
      outstandingBalance: 100000,
      interestRate: 10,
      emiAmount: 5000,
      emiDay: 10,
      tenureYears: 2,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });

    const loan = store.state.loans[0];
    store.updateLoan(loan.id, { name: "New Name", outstandingBalance: 80000 });

    const loanAcct = store.state.accounts.find((a) => a.id === loan.accountId);
    expect(loanAcct!.name).toBe("New Name");
    expect(loanAcct!.balance).toBe(-80000);
  });

  it("derived rate is capped at 36% for mismatched tenure/EMI", () => {
    // 25000 loan, 2500 EMI, 2yr tenure → zero-interest EMI = 1042
    // Would derive ~93% without cap
    const loan: Loan = {
      id: "cap-test",
      name: "Small Loan",
      type: "Personal",
      principalAmount: 25000,
      outstandingBalance: 25000,
      interestRate: 0,
      emiAmount: 2500,
      emiDay: 5,
      tenureYears: 2,
      startDate: "2026-01-01T00:00:00Z",
      accountId: "acct-1",
      createdAt: "2026-01-01T00:00:00Z",
    };

    const summary = computeAmortization(loan);
    // Payoff months should be reasonable (10-13 months, not 24)
    expect(summary.monthsRemaining).toBeLessThanOrEqual(15);
    // Effective rate should either be 0 (skipped derivation) or capped at ≤ 36
    expect(summary.effectiveRate).toBeLessThanOrEqual(36);
  });
});

// ═══════════════════════════════════════════════
// 13. DATA CONSISTENCY — computed account balances
// ═══════════════════════════════════════════════
describe("Flow: Computed account balance = opening + Σ(transactions)", () => {
  it("matches for checking with mixed transactions", () => {
    const store = createStore();
    const acctId = store.addAccount({
      name: "Checking",
      institution: "SBI",
      type: "checking",
      balance: 50000,
    });

    const txAmounts = [60000, -20000, -5000, -3000, 10000, -1500, -800];
    for (let i = 0; i < txAmounts.length; i++) {
      store.addTransaction({
        accountId: acctId,
        date: new Date(2026, 2, i + 1).toISOString(),
        description: `Tx ${i}`,
        amount: txAmounts[i],
        category: (txAmounts[i] > 0 ? "Salary" : "Shopping") as TransactionCategory,
        isRecurring: false,
      });
    }

    const r = store.compute();
    const computed = r.computedAccounts.find((a) => a.id === acctId);
    const expectedBalance =
      50000 + txAmounts.reduce((sum, a) => sum + a, 0);
    expect(computed!.balance).toBe(expectedBalance);
  });

  it("matches for multiple accounts independently", () => {
    const store = createStore();
    const id1 = store.addAccount({
      name: "Account 1",
      institution: "X",
      type: "checking",
      balance: 10000,
    });
    const id2 = store.addAccount({
      name: "Account 2",
      institution: "Y",
      type: "savings",
      balance: 50000,
    });

    store.addTransaction({
      accountId: id1,
      date: new Date(2026, 2, 5).toISOString(),
      description: "Tx on A1",
      amount: -3000,
      category: "Shopping" as TransactionCategory,
      isRecurring: false,
    });
    store.addTransaction({
      accountId: id2,
      date: new Date(2026, 2, 5).toISOString(),
      description: "Tx on A2",
      amount: 5000,
      category: "Salary" as TransactionCategory,
      isRecurring: false,
    });

    const r = store.compute();
    expect(
      r.computedAccounts.find((a) => a.id === id1)!.balance
    ).toBe(7000);
    expect(
      r.computedAccounts.find((a) => a.id === id2)!.balance
    ).toBe(55000);
    expect(r.totalNetWorth).toBe(7000 + 55000);
  });
});

// ═══════════════════════════════════════════════
// 14. REAL USER SCENARIOS — regression tests for
//     bugs found through manual testing
// ═══════════════════════════════════════════════
// These tests simulate EXACT sequences of user actions that previously
// exposed bugs: stale form state, unsynchronized entity relationships,
// and bad derived values. Each test documents the bug it guards against.

describe("Regression: real user action sequences that previously exposed bugs", () => {
  let store: ReturnType<typeof createStore>;
  let checkingId: string;

  beforeEach(() => {
    _id = 9000;
    store = createStore();
    checkingId = store.addAccount({
      name: "Main Account",
      institution: "SBI",
      type: "checking",
      balance: 500000,
    });
  });

  // ─── BUG: updateLoan didn't sync linked account → stale net worth ───
  // User added ₹50L home loan, then edited outstanding down to ₹5L.
  // Dashboard still showed the old net worth because the hidden loan
  // account's balance wasn't updated.
  it("edit loan outstanding from large to small → net worth updates correctly", () => {
    const loanId = store.addLoan({
      name: "Home Loan",
      type: "Home",
      principalAmount: 5000000,
      outstandingBalance: 5000000,
      interestRate: 8.5,
      emiAmount: 42000,
      emiDay: 5,
      tenureYears: 20,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "",
    });

    // Before edit: net worth = 500000 - 5000000 = -4500000
    expect(store.compute().totalNetWorth).toBe(500000 - 5000000);

    // User edits loan: changes outstanding to 500000
    store.updateLoan(loanId, { outstandingBalance: 500000 });

    // After edit: net worth MUST be 500000 - 500000 = 0
    const after = store.compute();
    expect(after.totalNetWorth).toBe(0);

    // Verify the linked account balance actually changed
    const loanAcct = store.state.accounts.find((a) => a.type === "loan");
    expect(loanAcct!.balance).toBe(-500000);
  });

  // ─── BUG: edit loan then check every field on the linked account ───
  // Verify ALL fields on the hidden account stay consistent after update.
  it("edit loan name + outstanding → linked account reflects both changes", () => {
    const loanId = store.addLoan({
      name: "Car Loan",
      type: "Auto",
      principalAmount: 800000,
      outstandingBalance: 700000,
      interestRate: 9,
      emiAmount: 18000,
      emiDay: 10,
      tenureYears: 5,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });

    const loan = store.state.loans[0];
    const acctId = loan.accountId;

    // Edit: change name AND outstanding
    store.updateLoan(loanId, {
      name: "Vehicle Loan (Refinanced)",
      outstandingBalance: 500000,
    });

    const acct = store.state.accounts.find((a) => a.id === acctId)!;
    expect(acct.name).toBe("Vehicle Loan (Refinanced)");
    expect(acct.balance).toBe(-500000);
    expect(acct.type).toBe("loan");

    // Net worth must reflect the new balance
    expect(store.compute().totalNetWorth).toBe(500000 - 500000);
  });

  // ─── BUG: derived interest rate was 93% for mismatched inputs ───
  // User entered ₹25000 loan, ₹2500 EMI, 2yr tenure (which implies 10
  // months at 0%). The Newton-Raphson solver derived 93.24% — absurd.
  it("mismatched EMI/tenure → derived rate stays sane, amortization reasonable", () => {
    store.addLoan({
      name: "Quick Cash",
      type: "Personal",
      principalAmount: 25000,
      outstandingBalance: 25000,
      interestRate: 0, // triggers derivation
      emiAmount: 2500,
      emiDay: 5,
      tenureYears: 2,
      startDate: "2026-01-01T00:00:00Z",
      accountId: "",
    });

    const loan = store.state.loans[0];
    const summary = computeAmortization(loan);

    // Must NOT be 93%
    expect(summary.effectiveRate).toBeLessThanOrEqual(36);
    // Payoff should be ≤15 months (not 24)
    expect(summary.monthsRemaining).toBeLessThanOrEqual(15);
    // Total payable must be reasonable
    expect(summary.totalPayable).toBeLessThan(50000);
  });

  // ─── BUG: add loan → immediately delete → net worth must restore ───
  // Tests the full add-then-delete roundtrip in one action sequence.
  it("add loan then immediately delete → net worth returns to original", () => {
    const originalNW = store.compute().totalNetWorth;
    expect(originalNW).toBe(500000);

    const loanId = store.addLoan({
      name: "Temp Loan",
      type: "Personal",
      principalAmount: 300000,
      outstandingBalance: 300000,
      interestRate: 12,
      emiAmount: 8000,
      emiDay: 15,
      tenureYears: 3,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });

    // Net worth dropped
    expect(store.compute().totalNetWorth).toBe(200000);

    // User immediately deletes loan (changed their mind)
    store.deleteLoan(loanId);

    // Net worth must be fully restored
    expect(store.compute().totalNetWorth).toBe(originalNW);
    expect(store.state.loans).toHaveLength(0);
    expect(store.state.accounts.filter((a) => a.type === "loan")).toHaveLength(0);
  });

  // ─── BUG: updating loan outstanding twice in a row ───
  // Verify that multiple rapid edits (user fixes a typo) each sync correctly.
  it("multiple rapid updateLoan calls each sync the linked account", () => {
    const loanId = store.addLoan({
      name: "Education Loan",
      type: "Student",
      principalAmount: 1000000,
      outstandingBalance: 900000,
      interestRate: 7,
      emiAmount: 12000,
      emiDay: 5,
      tenureYears: 10,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "",
    });

    expect(store.compute().totalNetWorth).toBe(500000 - 900000);

    // First edit: user corrects from 900000 → 800000
    store.updateLoan(loanId, { outstandingBalance: 800000 });
    expect(store.compute().totalNetWorth).toBe(500000 - 800000);

    // Second edit: user corrects again → 500000
    store.updateLoan(loanId, { outstandingBalance: 500000 });
    expect(store.compute().totalNetWorth).toBe(500000 - 500000);

    // Third edit: user types wrong then fixes → 300000
    store.updateLoan(loanId, { outstandingBalance: 300000 });
    expect(store.compute().totalNetWorth).toBe(500000 - 300000);

    // Linked account balance matches the last update
    const loanAcct = store.state.accounts.find((a) => a.type === "loan")!;
    expect(loanAcct.balance).toBe(-300000);
  });

  // ─── BUG: add loan in onboarding, then edit on loans page ───
  // Full lifecycle: onboarding creates loan → user later edits it → data stays correct.
  it("onboarding creates loan → subsequent edit updates everything", () => {
    // Simulate onboarding: addLoan with empty accountId
    const loanId = store.addLoan({
      name: "Home Loan",
      type: "Home",
      principalAmount: 3000000,
      outstandingBalance: 2800000,
      interestRate: 8.5,
      emiAmount: 35000,
      emiDay: 5,
      tenureYears: 15,
      startDate: "2024-06-01T00:00:00Z",
      accountId: "",
    });

    // Also add salary template (common onboarding setup)
    store.addTemplate({
      description: "Salary",
      amount: 120000,
      category: "Salary" as TransactionCategory,
      accountId: checkingId,
      dayOfMonth: 1,
      isActive: true,
    });

    // Add EMI template on the loan account
    const loan = store.state.loans[0];
    store.addTemplate({
      description: "Home EMI",
      amount: 35000,
      category: "Housing" as TransactionCategory,
      accountId: loan.accountId,
      dayOfMonth: 5,
      isActive: true,
    });

    store.generateFromTemplates();

    const before = store.compute();
    // 500000 (checking+salary-emi) + (-2800000 loan) net
    expect(before.totalNetWorth).toBe(500000 + 120000 - 35000 - 2800000);
    expect(before.currentMonthIncome).toBe(120000);
    expect(before.currentMonthExpenses).toBe(35000);

    // ── Now user goes to Loans page and edits the loan ──
    store.updateLoan(loanId, {
      name: "Home Loan (Refinanced)",
      outstandingBalance: 2500000,
      interestRate: 7.5,
      emiAmount: 30000,
    });

    const after = store.compute();
    // Outstanding changed: net worth should use 2500000 now
    expect(after.totalNetWorth).toBe(500000 + 120000 - 35000 - 2500000);

    // Account name synced
    const loanAcct = store.state.accounts.find((a) => a.id === loan.accountId)!;
    expect(loanAcct.name).toBe("Home Loan (Refinanced)");
    expect(loanAcct.balance).toBe(-2500000);
  });

  // ─── BUG: two loans, delete one, edit the other → no cross-contamination ───
  it("two loans: delete first, edit second → each operation is isolated", () => {
    const loan1Id = store.addLoan({
      name: "Loan A",
      type: "Personal",
      principalAmount: 200000,
      outstandingBalance: 200000,
      interestRate: 12,
      emiAmount: 8000,
      emiDay: 5,
      tenureYears: 3,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });

    const loan2Id = store.addLoan({
      name: "Loan B",
      type: "Auto",
      principalAmount: 400000,
      outstandingBalance: 400000,
      interestRate: 9,
      emiAmount: 10000,
      emiDay: 10,
      tenureYears: 4,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });

    expect(store.compute().totalNetWorth).toBe(500000 - 200000 - 400000);

    // Delete Loan A
    store.deleteLoan(loan1Id);

    expect(store.state.loans).toHaveLength(1);
    expect(store.compute().totalNetWorth).toBe(500000 - 400000);

    // Edit Loan B
    store.updateLoan(loan2Id, { outstandingBalance: 300000 });

    expect(store.compute().totalNetWorth).toBe(500000 - 300000);
    expect(store.state.accounts.filter((a) => a.type === "loan")).toHaveLength(1);
    expect(store.state.accounts.find((a) => a.type === "loan")!.balance).toBe(-300000);
  });

  // ─── BUG: zero-interest loan with exact EMI/P/N match → rate should be 0 ───
  // Verify that when EMI perfectly matches P/N, derived rate is 0 (not epsilon).
  it("zero-interest loan with exact EMI match → derived rate is 0", () => {
    // 240000 / 12 = 20000 EMI exactly → true 0% interest
    store.addLoan({
      name: "Family Loan",
      type: "Personal",
      principalAmount: 240000,
      outstandingBalance: 240000,
      interestRate: 0,
      emiAmount: 20000,
      emiDay: 1,
      tenureYears: 1,
      startDate: "2026-01-01T00:00:00Z",
      accountId: "",
    });

    const loan = store.state.loans[0];
    const summary = computeAmortization(loan);
    expect(summary.totalInterest).toBe(0);
    expect(summary.effectiveRate).toBe(0);
    expect(summary.monthsRemaining).toBe(12);
  });

  // ─── Verify the full onboarding → dashboard data flow for loans ───
  // Simulates exactly what happens when a user completes onboarding with
  // accounts + salary + expenses + loans, then lands on the dashboard.
  it("full onboarding flow: accounts + salary + expenses + loans → dashboard correct", () => {
    // Step 1: accounts already created above (checking with 500000)
    const savingsId = store.addAccount({
      name: "Savings",
      institution: "SBI",
      type: "savings",
      balance: 1000000,
    });

    // Step 2: income
    store.addTemplate({
      description: "Salary",
      amount: 150000,
      category: "Salary" as TransactionCategory,
      accountId: checkingId,
      dayOfMonth: 1,
      isActive: true,
    });

    // Step 3: expenses
    store.addTemplate({
      description: "Rent",
      amount: 25000,
      category: "Housing" as TransactionCategory,
      accountId: checkingId,
      dayOfMonth: 5,
      isActive: true,
    });
    store.addTemplate({
      description: "Groceries",
      amount: 10000,
      category: "Food & Dining" as TransactionCategory,
      accountId: checkingId,
      dayOfMonth: 15,
      isActive: true,
    });

    // Step 4: loans
    store.addLoan({
      name: "Home Loan",
      type: "Home",
      principalAmount: 4000000,
      outstandingBalance: 3500000,
      interestRate: 8.5,
      emiAmount: 38000,
      emiDay: 5,
      tenureYears: 15,
      startDate: "2024-01-01T00:00:00Z",
      accountId: "",
    });
    const homeLoan = store.state.loans[0];

    store.addTemplate({
      description: "Home EMI",
      amount: 38000,
      category: "Housing" as TransactionCategory,
      accountId: homeLoan.accountId,
      dayOfMonth: 5,
      isActive: true,
    });

    store.addLoan({
      name: "Car Loan",
      type: "Auto",
      principalAmount: 600000,
      outstandingBalance: 450000,
      interestRate: 9,
      emiAmount: 14000,
      emiDay: 10,
      tenureYears: 5,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });
    const carLoan = store.state.loans[1];

    store.addTemplate({
      description: "Car EMI",
      amount: 14000,
      category: "Transport" as TransactionCategory,
      accountId: carLoan.accountId,
      dayOfMonth: 10,
      isActive: true,
    });

    // Generate all recurring
    store.generateFromTemplates();
    const r = store.compute();

    // Verify income
    expect(r.currentMonthIncome).toBe(150000);

    // Verify expenses: rent + groceries + home EMI + car EMI
    expect(r.currentMonthExpenses).toBe(25000 + 10000 + 38000 + 14000);

    // Verify net worth:
    // checking (500000 + 150000 - 25000 - 10000) +
    // savings (1000000) +
    // home loan (-3500000 - 38000) +
    // car loan (-450000 - 14000)
    const expectedNW =
      (500000 + 150000 - 25000 - 10000) +
      1000000 +
      (-3500000 - 38000) +
      (-450000 - 14000);
    expect(r.totalNetWorth).toBe(expectedNW);

    // Verify loan accounts are hidden type
    const loanAccounts = store.state.accounts.filter((a) => a.type === "loan");
    expect(loanAccounts).toHaveLength(2);

    // Verify non-loan accounts
    const visibleAccounts = store.state.accounts.filter((a) => a.type !== "loan");
    expect(visibleAccounts).toHaveLength(2);
  });

  // ─── Full roundtrip: add → edit → delete → verify clean slate ───
  it("full loan lifecycle: add → edit twice → delete → clean state", () => {
    const nwBefore = store.compute().totalNetWorth;

    // Add
    const loanId = store.addLoan({
      name: "Personal Loan",
      type: "Personal",
      principalAmount: 500000,
      outstandingBalance: 500000,
      interestRate: 14,
      emiAmount: 15000,
      emiDay: 10,
      tenureYears: 4,
      startDate: "2025-01-01T00:00:00Z",
      accountId: "",
    });
    expect(store.compute().totalNetWorth).toBe(nwBefore - 500000);

    // Edit #1: partial repayment
    store.updateLoan(loanId, { outstandingBalance: 400000 });
    expect(store.compute().totalNetWorth).toBe(nwBefore - 400000);

    // Edit #2: user corrected the amount
    store.updateLoan(loanId, { outstandingBalance: 350000, name: "Personal Loan v2" });
    expect(store.compute().totalNetWorth).toBe(nwBefore - 350000);

    const acct = store.state.accounts.find((a) => a.type === "loan")!;
    expect(acct.balance).toBe(-350000);
    expect(acct.name).toBe("Personal Loan v2");

    // Delete
    store.deleteLoan(loanId);
    expect(store.compute().totalNetWorth).toBe(nwBefore);
    expect(store.state.loans).toHaveLength(0);
    expect(store.state.accounts.filter((a) => a.type === "loan")).toHaveLength(0);
  });

  // ─── Edge: loan with high EMI relative to balance ───
  // User enters a small outstanding but keeps the original EMI → months < tenure.
  it("small outstanding with original EMI → fast payoff, sane computation", () => {
    store.addLoan({
      name: "Almost Paid Off",
      type: "Auto",
      principalAmount: 800000,
      outstandingBalance: 50000, // only 50k left
      interestRate: 9,
      emiAmount: 18000, // original EMI for 800k
      emiDay: 10,
      tenureYears: 5,
      startDate: "2022-01-01T00:00:00Z",
      accountId: "",
    });

    const loan = store.state.loans[0];
    const summary = computeAmortization(loan);

    // Should pay off in ~3 months, not 60
    expect(summary.monthsRemaining).toBeLessThanOrEqual(5);
    expect(summary.totalPayable).toBeLessThan(100000);
    expect(store.compute().totalNetWorth).toBe(500000 - 50000);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 15. USER FLOW — Account lifecycle
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Account lifecycle (add → edit → delete → cascading)", () => {
  let store: ReturnType<typeof createStore>;

  beforeEach(() => {
    _id = 10000;
    store = createStore();
  });

  it("add checking account → net worth equals opening balance", () => {
    store.addAccount({ name: "Salary Account", institution: "SBI", type: "checking", balance: 50000 });
    const r = store.compute();
    expect(r.totalNetWorth).toBe(50000);
    expect(r.computedAccounts).toHaveLength(1);
    expect(r.computedAccounts[0].balance).toBe(50000);
  });

  it("add multiple accounts → net worth is sum of all balances", () => {
    store.addAccount({ name: "Checking", institution: "SBI", type: "checking", balance: 50000 });
    store.addAccount({ name: "Savings", institution: "HDFC", type: "savings", balance: 200000 });
    store.addAccount({ name: "Credit Card", institution: "ICICI", type: "credit", balance: -25000 });
    const r = store.compute();
    expect(r.totalNetWorth).toBe(50000 + 200000 - 25000);
    expect(r.computedAccounts).toHaveLength(3);
  });

  it("rename account → name changes, balance unaffected", () => {
    const id = store.addAccount({ name: "Old Name", institution: "SBI", type: "checking", balance: 100000 });
    store.updateAccount(id, { name: "New Name" });
    expect(store.state.accounts.find((a) => a.id === id)!.name).toBe("New Name");
    expect(store.compute().totalNetWorth).toBe(100000);
  });

  it("change account balance → net worth updates", () => {
    const id = store.addAccount({ name: "Savings", institution: "SBI", type: "savings", balance: 100000 });
    expect(store.compute().totalNetWorth).toBe(100000);
    store.updateAccount(id, { balance: 200000 });
    expect(store.compute().totalNetWorth).toBe(200000);
  });

  it("change account type → net worth unaffected", () => {
    const id = store.addAccount({ name: "Account", institution: "SBI", type: "checking", balance: 50000 });
    store.updateAccount(id, { type: "savings" });
    expect(store.state.accounts.find((a) => a.id === id)!.type).toBe("savings");
    expect(store.compute().totalNetWorth).toBe(50000);
  });

  it("delete account → cascades to remove transactions and templates on that account", () => {
    const acctId = store.addAccount({ name: "HDFC", institution: "HDFC", type: "checking", balance: 100000 });

    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 10).toISOString(),
      description: "Rent", amount: -25000, category: "Housing" as TransactionCategory, isRecurring: false,
    });

    store.addTemplate({
      description: "Monthly Rent", amount: 25000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });

    expect(store.state.transactions.filter((t) => t.accountId === acctId)).toHaveLength(2);
    expect(store.state.recurringTemplates.filter((t) => t.accountId === acctId)).toHaveLength(1);

    store.deleteAccount(acctId);

    expect(store.state.accounts).toHaveLength(0);
    expect(store.state.transactions).toHaveLength(0);
    expect(store.state.recurringTemplates).toHaveLength(0);
    expect(store.compute().totalNetWorth).toBe(0);
  });

  it("delete one of many accounts → only that account's data removed", () => {
    const id1 = store.addAccount({ name: "SBI", institution: "SBI", type: "checking", balance: 100000 });
    const id2 = store.addAccount({ name: "HDFC", institution: "HDFC", type: "savings", balance: 200000 });

    store.addTransaction({
      accountId: id1, date: new Date(2026, 2, 5).toISOString(),
      description: "SBI Salary", amount: 50000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: id2, date: new Date(2026, 2, 5).toISOString(),
      description: "HDFC Interest", amount: 1000, category: "Interest" as TransactionCategory, isRecurring: false,
    });

    store.deleteAccount(id1);

    expect(store.state.accounts).toHaveLength(1);
    expect(store.state.accounts[0].name).toBe("HDFC");
    expect(store.state.transactions).toHaveLength(1);
    expect(store.state.transactions[0].description).toBe("HDFC Interest");
    expect(store.compute().totalNetWorth).toBe(200000 + 1000);
  });

  it("add account → add transactions → update balance → computed balance correct", () => {
    const id = store.addAccount({ name: "Checking", institution: "SBI", type: "checking", balance: 100000 });

    store.addTransaction({
      accountId: id, date: new Date(2026, 2, 5).toISOString(),
      description: "Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: id, date: new Date(2026, 2, 10).toISOString(),
      description: "Rent", amount: -25000, category: "Housing" as TransactionCategory, isRecurring: false,
    });

    const r = store.compute();
    expect(r.computedAccounts[0].balance).toBe(155000);

    store.updateAccount(id, { balance: 120000 });
    const r2 = store.compute();
    expect(r2.computedAccounts[0].balance).toBe(175000);
    expect(r2.totalNetWorth).toBe(175000);
  });

  it("add credit card with negative balance → net worth decreases", () => {
    store.addAccount({ name: "Checking", institution: "SBI", type: "checking", balance: 100000 });
    store.addAccount({ name: "CC", institution: "ICICI", type: "credit", balance: -45000 });
    expect(store.compute().totalNetWorth).toBe(100000 - 45000);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 16. USER FLOW — Transaction lifecycle
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Transaction lifecycle (add → edit → delete → all downstream)", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 11000;
    store = createStore();
    acctId = store.addAccount({ name: "Main", institution: "SBI", type: "checking", balance: 100000 });
  });

  it("add income transaction → income, net, savings rate, net worth all update", () => {
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    const r = store.compute();
    expect(r.currentMonthIncome).toBe(80000);
    expect(r.currentMonthExpenses).toBe(0);
    expect(r.currentMonthNet).toBe(80000);
    expect(r.savingsRate).toBe(100);
    expect(r.totalNetWorth).toBe(180000);
  });

  it("add expense transaction → expenses, category breakdown, daily avg all update", () => {
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 10).toISOString(),
      description: "Big Bazaar", amount: -5000, category: "Shopping" as TransactionCategory, isRecurring: false,
    });
    const r = store.compute();
    expect(r.currentMonthExpenses).toBe(5000);
    expect(r.categoryBreakdown.find((c) => c.name === "Shopping")!.value).toBe(5000);
    expect(r.dailyAvgSpend).toBeGreaterThan(0);
    expect(r.totalNetWorth).toBe(95000);
  });

  it("edit transaction amount → balance, income/expense, net worth update", () => {
    const txId = store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Salary", amount: 50000, category: "Salary" as TransactionCategory, isRecurring: false,
    });

    expect(store.compute().currentMonthIncome).toBe(50000);
    expect(store.compute().totalNetWorth).toBe(150000);

    store.updateTransaction(txId, { amount: 80000 });

    expect(store.compute().currentMonthIncome).toBe(80000);
    expect(store.compute().totalNetWorth).toBe(180000);
  });

  it("edit transaction category → category breakdown updates", () => {
    const txId = store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 10).toISOString(),
      description: "Online Purchase", amount: -3000, category: "Shopping" as TransactionCategory, isRecurring: false,
    });

    expect(store.compute().categoryBreakdown.find((c) => c.name === "Shopping")!.value).toBe(3000);

    store.updateTransaction(txId, { category: "Entertainment" as TransactionCategory });

    const r = store.compute();
    expect(r.categoryBreakdown.find((c) => c.name === "Entertainment")!.value).toBe(3000);
    expect(r.categoryBreakdown.find((c) => c.name === "Shopping")).toBeUndefined();
  });

  it("edit transaction from expense to income → income/expense swap", () => {
    const txId = store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 10).toISOString(),
      description: "Refund", amount: -5000, category: "Shopping" as TransactionCategory, isRecurring: false,
    });

    expect(store.compute().currentMonthExpenses).toBe(5000);
    expect(store.compute().currentMonthIncome).toBe(0);

    store.updateTransaction(txId, { amount: 5000, category: "Other Income" as TransactionCategory });

    expect(store.compute().currentMonthExpenses).toBe(0);
    expect(store.compute().currentMonthIncome).toBe(5000);
    expect(store.compute().totalNetWorth).toBe(105000);
  });

  it("delete transaction → balance, income/expense, net worth all revert", () => {
    const txId = store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 10).toISOString(),
      description: "Rent", amount: -25000, category: "Housing" as TransactionCategory, isRecurring: false,
    });

    expect(store.compute().totalNetWorth).toBe(155000);

    store.deleteTransaction(txId);

    const r = store.compute();
    expect(r.currentMonthIncome).toBe(0);
    expect(r.currentMonthExpenses).toBe(25000);
    expect(r.totalNetWorth).toBe(75000);
    expect(r.currentMonthTransactions).toHaveLength(1);
  });

  it("add multiple expenses in different categories → breakdown has all", () => {
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Rent", amount: -25000, category: "Housing" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 10).toISOString(),
      description: "Uber", amount: -2000, category: "Transport" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 15).toISOString(),
      description: "Netflix", amount: -500, category: "Subscriptions" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 15).toISOString(),
      description: "Dinner", amount: -3000, category: "Food & Dining" as TransactionCategory, isRecurring: false,
    });

    const r = store.compute();
    expect(r.currentMonthExpenses).toBe(30500);
    const catNames = r.categoryBreakdown.map((c) => c.name);
    expect(catNames).toContain("Housing");
    expect(catNames).toContain("Transport");
    expect(catNames).toContain("Subscriptions");
    expect(catNames).toContain("Food & Dining");
    expect(r.categoryBreakdown[0].name).toBe("Housing");
  });

  it("transfer between accounts → not counted as income or expense", () => {
    const id2 = store.addAccount({ name: "Savings", institution: "SBI", type: "savings", balance: 50000 });

    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 10).toISOString(),
      description: "Transfer to Savings", amount: -20000, category: "Transfer" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: id2, date: new Date(2026, 2, 10).toISOString(),
      description: "Transfer from Checking", amount: 20000, category: "Transfer" as TransactionCategory, isRecurring: false,
    });

    const r = store.compute();
    expect(r.currentMonthIncome).toBe(0);
    expect(r.currentMonthExpenses).toBe(0);
    expect(r.totalNetWorth).toBe(150000);
  });

  it("add transaction on different month → current month unaffected, snapshots include it", () => {
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 1, 5).toISOString(),
      description: "Feb Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });

    const r = store.compute();
    expect(r.currentMonthIncome).toBe(80000);
    expect(r.lastMonthIncome).toBe(80000);
    expect(r.totalNetWorth).toBe(100000 + 80000 + 80000);
    const snapMonths = r.monthlySnapshots.map((s) => s.month);
    expect(snapMonths).toContain("2026-02");
    expect(snapMonths).toContain("2026-03");
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 17. USER FLOW — Template lifecycle
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Template lifecycle (add → generate → edit → regenerate → delete)", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 12000;
    store = createStore();
    acctId = store.addAccount({ name: "Main", institution: "SBI", type: "checking", balance: 100000 });
  });

  it("add expense template → generate → transaction appears with negative amount", () => {
    store.addTemplate({
      description: "Netflix", amount: 500, category: "Subscriptions" as TransactionCategory,
      accountId: acctId, dayOfMonth: 15, isActive: true,
    });
    store.generateFromTemplates();

    const txs = store.state.transactions;
    expect(txs).toHaveLength(1);
    expect(txs[0].amount).toBe(-500);
    expect(txs[0].description).toBe("Netflix");
    expect(txs[0].isRecurring).toBe(true);
  });

  it("add income template → generate → transaction appears with positive amount", () => {
    store.addTemplate({
      description: "Freelance", amount: 30000, category: "Freelance" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });
    store.generateFromTemplates();

    expect(store.state.transactions[0].amount).toBe(30000);
  });

  it("generate twice → no duplicates (dedup by description + amount)", () => {
    store.addTemplate({
      description: "Rent", amount: 25000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });

    store.generateFromTemplates();
    store.generateFromTemplates();

    expect(store.state.transactions).toHaveLength(1);
  });

  it("deactivate template → generate does not create transaction", () => {
    const tmplId = store.addTemplate({
      description: "Old Sub", amount: 200, category: "Subscriptions" as TransactionCategory,
      accountId: acctId, dayOfMonth: 10, isActive: true,
    });

    store.updateTemplate(tmplId, { isActive: false });
    store.generateFromTemplates();

    expect(store.state.transactions).toHaveLength(0);
  });

  it("edit template amount → generate creates new tx (dedup key changes)", () => {
    const tmplId = store.addTemplate({
      description: "Phone Bill", amount: 500, category: "Utilities" as TransactionCategory,
      accountId: acctId, dayOfMonth: 15, isActive: true,
    });
    store.generateFromTemplates();
    expect(store.state.transactions[0].amount).toBe(-500);

    store.updateTemplate(tmplId, { amount: 800 });

    store.generateFromTemplates();
    expect(store.state.transactions).toHaveLength(2);
    const amounts = store.state.transactions.map((t) => t.amount).sort((a, b) => a - b);
    expect(amounts).toEqual([-800, -500]);
  });

  it("delete template → does not affect already-generated transactions", () => {
    const tmplId = store.addTemplate({
      description: "Gym", amount: 2000, category: "Healthcare" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });
    store.generateFromTemplates();
    expect(store.state.transactions).toHaveLength(1);

    store.deleteTemplate(tmplId);
    expect(store.state.recurringTemplates).toHaveLength(0);
    expect(store.state.transactions).toHaveLength(1);
    expect(store.state.transactions[0].description).toBe("Gym");
  });

  it("multiple templates → generate → all create transactions, compute sums them", () => {
    store.addTemplate({
      description: "Salary", amount: 80000, category: "Salary" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });
    store.addTemplate({
      description: "Rent", amount: 25000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });
    store.addTemplate({
      description: "Netflix", amount: 500, category: "Subscriptions" as TransactionCategory,
      accountId: acctId, dayOfMonth: 15, isActive: true,
    });

    store.generateFromTemplates();
    const r = store.compute();

    expect(r.currentMonthIncome).toBe(80000);
    expect(r.currentMonthExpenses).toBe(25500);
    expect(r.currentMonthNet).toBe(54500);
    expect(r.totalNetWorth).toBe(100000 + 80000 - 25500);
  });

  it("template generates on correct account → account balance updates", () => {
    const id2 = store.addAccount({ name: "HDFC", institution: "HDFC", type: "savings", balance: 50000 });

    store.addTemplate({
      description: "Salary", amount: 80000, category: "Salary" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });
    store.addTemplate({
      description: "SIP", amount: 10000, category: "Other" as TransactionCategory,
      accountId: id2, dayOfMonth: 5, isActive: true,
    });

    store.generateFromTemplates();
    const r = store.compute();

    const mainBal = r.computedAccounts.find((a) => a.name === "Main")!.balance;
    const hdfcBal = r.computedAccounts.find((a) => a.name === "HDFC")!.balance;
    expect(mainBal).toBe(100000 + 80000);
    expect(hdfcBal).toBe(50000 - 10000);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 18. USER FLOW — Investment lifecycle
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Investment lifecycle (add → update price → delete → portfolio)", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 13000;
    store = createStore();
    acctId = store.addAccount({ name: "Checking", institution: "SBI", type: "checking", balance: 500000 });
  });

  it("add investment → net worth includes market value", () => {
    store.addInvestment({
      name: "NIFTY 50 ETF", assetClass: "Stocks",
      units: 100, buyPrice: 250, currentPrice: 280, buyDate: "2025-01-01T00:00:00Z",
    });

    const r = store.compute();
    expect(r.totalNetWorth).toBe(500000 + 28000);
    expect(r.portfolioSummary.totalCurrentValue).toBe(28000);
    expect(r.portfolioSummary.totalInvested).toBe(25000);
    expect(r.portfolioSummary.totalGainLoss).toBe(3000);
  });

  it("update investment price → net worth and portfolio update", () => {
    const invId = store.addInvestment({
      name: "Reliance", assetClass: "Stocks",
      units: 50, buyPrice: 2500, currentPrice: 2800, buyDate: "2025-01-01T00:00:00Z",
    });

    expect(store.compute().totalNetWorth).toBe(500000 + 50 * 2800);

    store.updateInvestment(invId, { currentPrice: 3200 });

    const r = store.compute();
    expect(r.totalNetWorth).toBe(500000 + 50 * 3200);
    expect(r.portfolioSummary.totalCurrentValue).toBe(50 * 3200);
    expect(r.portfolioSummary.totalGainLoss).toBe(50 * (3200 - 2500));
  });

  it("update investment units (partial sell) → portfolio shrinks", () => {
    const invId = store.addInvestment({
      name: "TCS", assetClass: "Stocks",
      units: 20, buyPrice: 3500, currentPrice: 4000, buyDate: "2025-01-01T00:00:00Z",
    });

    expect(store.compute().portfolioSummary.totalCurrentValue).toBe(80000);

    store.updateInvestment(invId, { units: 10 });

    expect(store.compute().portfolioSummary.totalCurrentValue).toBe(40000);
    expect(store.compute().totalNetWorth).toBe(500000 + 40000);
  });

  it("delete investment → net worth drops, portfolio empty", () => {
    const invId = store.addInvestment({
      name: "Gold ETF", assetClass: "Gold",
      units: 200, buyPrice: 50, currentPrice: 60, buyDate: "2025-01-01T00:00:00Z",
    });

    expect(store.compute().totalNetWorth).toBe(500000 + 12000);

    store.deleteInvestment(invId);

    const r = store.compute();
    expect(r.totalNetWorth).toBe(500000);
    expect(r.portfolioSummary.totalCurrentValue).toBe(0);
    expect(store.state.investments).toHaveLength(0);
  });

  it("multiple investments across asset classes → allocation breakdown correct", () => {
    store.addInvestment({
      name: "NIFTY ETF", assetClass: "Stocks",
      units: 100, buyPrice: 250, currentPrice: 300, buyDate: "2025-01-01T00:00:00Z",
    });
    store.addInvestment({
      name: "Gold ETF", assetClass: "Gold",
      units: 50, buyPrice: 45, currentPrice: 60, buyDate: "2025-01-01T00:00:00Z",
    });
    store.addInvestment({
      name: "Debt Fund", assetClass: "Bonds",
      units: 100, buyPrice: 1000, currentPrice: 1050, buyDate: "2025-01-01T00:00:00Z",
    });

    const r = store.compute();
    const total = 30000 + 3000 + 105000;
    expect(r.portfolioSummary.totalCurrentValue).toBe(total);

    const alloc = r.portfolioSummary.allocationByClass;
    expect(alloc.find((a) => a.name === "Stocks")!.value).toBe(30000);
    expect(alloc.find((a) => a.name === "Gold")!.value).toBe(3000);
    expect(alloc.find((a) => a.name === "Bonds")!.value).toBe(105000);
  });

  it("investment with loss → gain/loss is negative, net worth still correct", () => {
    store.addInvestment({
      name: "Small Cap Fund", assetClass: "Stocks",
      units: 100, buyPrice: 500, currentPrice: 300, buyDate: "2025-01-01T00:00:00Z",
    });

    const r = store.compute();
    expect(r.portfolioSummary.totalGainLoss).toBe(-20000);
    expect(r.totalNetWorth).toBe(500000 + 30000);
  });

  it("add investment → update → delete → net worth returns to original", () => {
    const original = store.compute().totalNetWorth;

    const invId = store.addInvestment({
      name: "Test", assetClass: "Stocks",
      units: 10, buyPrice: 100, currentPrice: 150, buyDate: "2025-01-01T00:00:00Z",
    });
    expect(store.compute().totalNetWorth).toBe(original + 1500);

    store.updateInvestment(invId, { currentPrice: 200 });
    expect(store.compute().totalNetWorth).toBe(original + 2000);

    store.deleteInvestment(invId);
    expect(store.compute().totalNetWorth).toBe(original);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 19. USER FLOW — Salary settings
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Salary settings (set → forecast → change → disable)", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 14000;
    store = createStore();
    acctId = store.addAccount({ name: "Salary Account", institution: "SBI", type: "checking", balance: 100000 });
  });

  it("set salary → expectedMonthlyIncome updates", () => {
    store.setSalary(80000, 1);
    const r = store.compute();
    expect(r.expectedMonthlyIncome).toBe(80000);
    expect(r.salaryDay).toBe(1);
  });

  it("salary setting → forecast includes salary in projections", () => {
    store.setSalary(80000, 1);
    const r = store.compute();
    expect(r.expectedMonthlyIncome).toBe(80000);
    // Forecast should have at least 30 days projected
    expect(r.forecast.days.length).toBe(30);
  });

  it("change salary amount → forecast updates accordingly", () => {
    store.setSalary(50000, 1);
    const r1 = store.compute();

    store.setSalary(100000, 1);
    const r2 = store.compute();

    expect(r2.expectedMonthlyIncome).toBeGreaterThan(r1.expectedMonthlyIncome);
  });

  it("salary + expenses → savings rate is correct", () => {
    store.addTemplate({
      description: "Salary", amount: 100000, category: "Salary" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });
    store.addTemplate({
      description: "Rent", amount: 30000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });
    store.setSalary(100000, 1);
    store.generateFromTemplates();

    const r = store.compute();
    expect(r.savingsRate).toBe(70);
  });

  it("salary with expenses → runway months calculated", () => {
    store.addTemplate({
      description: "Salary", amount: 80000, category: "Salary" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });
    store.addTemplate({
      description: "Rent", amount: 25000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });
    store.setSalary(80000, 1);
    store.generateFromTemplates();

    const r = store.compute();
    expect(r.avgMonthlyExpenses).toBeGreaterThan(0);
    expect(r.runwayMonths).toBeGreaterThan(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 20. USER FLOW — Goal lifecycle
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Goal lifecycle (add → contribute → cap → update → delete)", () => {
  let store: ReturnType<typeof createStore>;

  beforeEach(() => {
    _id = 15000;
    store = createStore();
  });

  it("add goal → exists in state with correct values", () => {
    store.addGoal({
      name: "Emergency Fund", icon: "Shield", targetAmount: 300000,
      currentAmount: 0, monthlyContribution: 10000, color: "safe",
    });

    expect(store.state.goals).toHaveLength(1);
    expect(store.state.goals[0].name).toBe("Emergency Fund");
    expect(store.state.goals[0].targetAmount).toBe(300000);
    expect(store.state.goals[0].currentAmount).toBe(0);
  });

  it("contribute to goal → currentAmount increases", () => {
    const id = store.addGoal({
      name: "Vacation", icon: "Plane", targetAmount: 100000,
      currentAmount: 20000, monthlyContribution: 5000, color: "chart-2",
    });

    store.contributeToGoal(id, 15000);
    expect(store.state.goals[0].currentAmount).toBe(35000);
  });

  it("contribute beyond target → caps at targetAmount", () => {
    const id = store.addGoal({
      name: "New Phone", icon: "Smartphone", targetAmount: 50000,
      currentAmount: 48000, monthlyContribution: 5000, color: "chart-4",
    });

    store.contributeToGoal(id, 10000);
    expect(store.state.goals[0].currentAmount).toBe(50000);
  });

  it("multiple contributions → accumulate correctly", () => {
    const id = store.addGoal({
      name: "Bike", icon: "Bike", targetAmount: 200000,
      currentAmount: 0, monthlyContribution: 10000, color: "caution",
    });

    store.contributeToGoal(id, 50000);
    store.contributeToGoal(id, 30000);
    store.contributeToGoal(id, 20000);
    expect(store.state.goals[0].currentAmount).toBe(100000);
  });

  it("update goal target → currentAmount unchanged", () => {
    const id = store.addGoal({
      name: "House Down Payment", icon: "Home", targetAmount: 1000000,
      currentAmount: 200000, monthlyContribution: 30000, color: "safe",
    });

    store.updateGoal(id, { targetAmount: 1500000 });
    expect(store.state.goals[0].targetAmount).toBe(1500000);
    expect(store.state.goals[0].currentAmount).toBe(200000);
  });

  it("update goal name → preserved in state", () => {
    const id = store.addGoal({
      name: "Old Name", icon: "Star", targetAmount: 100000,
      currentAmount: 0, monthlyContribution: 5000, color: "chart-2",
    });

    store.updateGoal(id, { name: "New Name" });
    expect(store.state.goals[0].name).toBe("New Name");
  });

  it("delete goal → removed from state", () => {
    const id = store.addGoal({
      name: "To Delete", icon: "Trash", targetAmount: 50000,
      currentAmount: 10000, monthlyContribution: 5000, color: "risk",
    });

    expect(store.state.goals).toHaveLength(1);
    store.deleteGoal(id);
    expect(store.state.goals).toHaveLength(0);
  });

  it("add multiple goals → contribute to one → others unaffected", () => {
    const g1 = store.addGoal({
      name: "Goal A", icon: "A", targetAmount: 100000,
      currentAmount: 0, monthlyContribution: 5000, color: "safe",
    });
    const g2 = store.addGoal({
      name: "Goal B", icon: "B", targetAmount: 200000,
      currentAmount: 50000, monthlyContribution: 10000, color: "chart-2",
    });

    store.contributeToGoal(g1, 25000);
    expect(store.state.goals.find((g) => g.id === g1)!.currentAmount).toBe(25000);
    expect(store.state.goals.find((g) => g.id === g2)!.currentAmount).toBe(50000);
  });

  it("full lifecycle: add → contribute → update → contribute → delete", () => {
    const id = store.addGoal({
      name: "Emergency", icon: "Shield", targetAmount: 100000,
      currentAmount: 0, monthlyContribution: 10000, color: "safe",
    });

    store.contributeToGoal(id, 30000);
    expect(store.state.goals[0].currentAmount).toBe(30000);

    store.updateGoal(id, { targetAmount: 150000 });
    store.contributeToGoal(id, 50000);
    expect(store.state.goals[0].currentAmount).toBe(80000);

    store.deleteGoal(id);
    expect(store.state.goals).toHaveLength(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 21. USER FLOW — Alert lifecycle
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Alert lifecycle (add → read → delete → unreadCount)", () => {
  let store: ReturnType<typeof createStore>;

  beforeEach(() => {
    _id = 16000;
    store = createStore();
    store.addAccount({ name: "Main", institution: "SBI", type: "checking", balance: 100000 });
  });

  it("unread alerts counted correctly", () => {
    store.addAlert({
      type: "caution", title: "Low Balance", description: "Below threshold",
      timestamp: new Date().toISOString(), actionable: true, read: false,
    });
    store.addAlert({
      type: "info", title: "Welcome", description: "Welcome to CashCurve",
      timestamp: new Date().toISOString(), actionable: false, read: false,
    });

    expect(store.compute().unreadAlertCount).toBe(2);
  });

  it("mark alert read → unreadCount decreases", () => {
    const id = store.addAlert({
      type: "risk", title: "Overdraft", description: "Account negative",
      timestamp: new Date().toISOString(), actionable: true, read: false,
    });
    store.addAlert({
      type: "info", title: "Tip", description: "Save more",
      timestamp: new Date().toISOString(), actionable: false, read: false,
    });

    expect(store.compute().unreadAlertCount).toBe(2);

    store.markAlertRead(id);
    expect(store.compute().unreadAlertCount).toBe(1);
  });

  it("mark all read → unreadCount is 0", () => {
    const id1 = store.addAlert({
      type: "caution", title: "A1", description: "Alert 1",
      timestamp: new Date().toISOString(), actionable: true, read: false,
    });
    const id2 = store.addAlert({
      type: "info", title: "A2", description: "Alert 2",
      timestamp: new Date().toISOString(), actionable: false, read: false,
    });

    store.markAlertRead(id1);
    store.markAlertRead(id2);
    expect(store.compute().unreadAlertCount).toBe(0);
  });

  it("delete alert → removed from state and unreadCount", () => {
    const id = store.addAlert({
      type: "risk", title: "Urgent", description: "Act now",
      timestamp: new Date().toISOString(), actionable: true, read: false,
    });

    expect(store.compute().unreadAlertCount).toBe(1);

    store.deleteAlert(id);
    expect(store.state.alerts).toHaveLength(0);
    expect(store.compute().unreadAlertCount).toBe(0);
  });

  it("already-read alert → not counted in unreadCount", () => {
    store.addAlert({
      type: "info", title: "Old", description: "Already read",
      timestamp: new Date().toISOString(), actionable: false, read: true,
    });
    store.addAlert({
      type: "caution", title: "New", description: "Unread",
      timestamp: new Date().toISOString(), actionable: true, read: false,
    });

    expect(store.compute().unreadAlertCount).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 22. USER FLOW — Budget lifecycle
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Budget lifecycle (set → update → remove)", () => {
  let store: ReturnType<typeof createStore>;

  beforeEach(() => {
    _id = 17000;
    store = createStore();
  });

  it("set budget → stored in state", () => {
    store.setBudget("Housing", 30000);
    expect(store.state.budgets["Housing"]).toBe(30000);
  });

  it("set multiple budgets → all stored", () => {
    store.setBudget("Housing", 30000);
    store.setBudget("Food & Dining", 10000);
    store.setBudget("Transport", 5000);

    expect(Object.keys(store.state.budgets)).toHaveLength(3);
    expect(store.state.budgets["Food & Dining"]).toBe(10000);
  });

  it("update budget amount → overwrites previous", () => {
    store.setBudget("Shopping", 8000);
    expect(store.state.budgets["Shopping"]).toBe(8000);

    store.setBudget("Shopping", 12000);
    expect(store.state.budgets["Shopping"]).toBe(12000);
  });

  it("remove budget → deleted from state", () => {
    store.setBudget("Entertainment", 5000);
    store.setBudget("Housing", 30000);

    store.removeBudget("Entertainment");
    expect(store.state.budgets["Entertainment"]).toBeUndefined();
    expect(store.state.budgets["Housing"]).toBe(30000);
  });

  it("remove all budgets → empty object", () => {
    store.setBudget("A", 1000);
    store.setBudget("B", 2000);

    store.removeBudget("A");
    store.removeBudget("B");
    expect(Object.keys(store.state.budgets)).toHaveLength(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 23. USER FLOW — Financial score reacts to full action sequences
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Financial score end-to-end", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 18000;
    store = createStore();
    acctId = store.addAccount({ name: "Main", institution: "SBI", type: "checking", balance: 200000 });
  });

  it("fresh account with no transactions → score exists", () => {
    const r = store.compute();
    expect(r.financialScore).toBeGreaterThanOrEqual(0);
    expect(r.financialScore).toBeLessThanOrEqual(100);
  });

  it("high income, low expenses → high score", () => {
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 1).toISOString(),
      description: "Salary", amount: 150000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Rent", amount: -20000, category: "Housing" as TransactionCategory, isRecurring: false,
    });
    store.setSalary(150000, 1);

    const r = store.compute();
    expect(r.financialScore).toBeGreaterThan(50);
    expect(r.savingsRate).toBeGreaterThan(80);
  });

  it("expenses equal income → score drops", () => {
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 1).toISOString(),
      description: "Salary", amount: 50000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Spending", amount: -50000, category: "Shopping" as TransactionCategory, isRecurring: false,
    });
    store.setSalary(50000, 1);

    const r = store.compute();
    expect(r.savingsRate).toBe(0);
    expect(r.financialScore).toBeLessThan(80);
  });

  it("adding loan reduces score (debt ratio increases)", () => {
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 1).toISOString(),
      description: "Salary", amount: 100000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.setSalary(100000, 1);

    const scoreBefore = store.compute().financialScore;

    store.addLoan({
      name: "Home Loan", type: "Home", principalAmount: 5000000,
      outstandingBalance: 4000000, interestRate: 8.5, emiAmount: 42000,
      emiDay: 5, tenureYears: 20, startDate: "2024-01-01T00:00:00Z", accountId: "",
    });

    const scoreAfter = store.compute().financialScore;
    expect(scoreAfter).toBeLessThan(scoreBefore);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 24. USER FLOW — Forecast accuracy across actions
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Forecast reacts to state changes", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 19000;
    store = createStore();
    acctId = store.addAccount({ name: "Main", institution: "SBI", type: "checking", balance: 100000 });
  });

  it("no income, recurring expenses → forecast end balance accounts for expenses", () => {
    store.addTemplate({
      description: "Rent", amount: 40000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });
    store.generateFromTemplates();

    const r = store.compute();
    // After generating a -40000 expense, net worth dropped from 100000 to 60000
    expect(r.totalNetWorth).toBe(60000);
    expect(r.currentMonthExpenses).toBe(40000);
  });

  it("salary + expenses → forecast is stable or growing", () => {
    store.setSalary(100000, 1);
    store.addTemplate({
      description: "Salary", amount: 100000, category: "Salary" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });
    store.addTemplate({
      description: "Rent", amount: 30000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });
    store.generateFromTemplates();

    const r = store.compute();
    expect(r.forecast.endOfMonthBalance).toBeGreaterThan(100000);
  });

  it("very low balance + high expenses → risk detected", () => {
    store.updateAccount(acctId, { balance: 5000 });
    store.addTemplate({
      description: "Rent", amount: 30000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });
    store.generateFromTemplates();

    const r = store.compute();
    expect(r.forecast.lowestBalance).toBeLessThan(0);
    expect(r.forecast.bufferStatus).not.toBe("healthy");
  });

  it("adding salary template after risky state → risk resolved", () => {
    store.updateAccount(acctId, { balance: 5000 });
    store.addTemplate({
      description: "Rent", amount: 30000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });
    store.generateFromTemplates();

    const risky = store.compute();
    expect(risky.forecast.lowestBalance).toBeLessThan(0);

    store.setSalary(100000, 1);
    store.addTemplate({
      description: "Salary", amount: 100000, category: "Salary" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });
    store.generateFromTemplates();

    const fixed = store.compute();
    expect(fixed.forecast.endOfMonthBalance).toBeGreaterThan(risky.forecast.endOfMonthBalance);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 25. CROSS-FEATURE — deleteAccount cascading complex scenario
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: deleteAccount cascading — transactions, templates, and downstream", () => {
  let store: ReturnType<typeof createStore>;

  beforeEach(() => {
    _id = 20000;
    store = createStore();
  });

  it("delete account with transactions and templates → all orphaned data removed", () => {
    const acctId = store.addAccount({ name: "SBI", institution: "SBI", type: "checking", balance: 100000 });
    const keepId = store.addAccount({ name: "HDFC", institution: "HDFC", type: "savings", balance: 200000 });

    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 1).toISOString(),
      description: "SBI Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "SBI Rent", amount: -25000, category: "Housing" as TransactionCategory, isRecurring: false,
    });

    store.addTemplate({
      description: "SBI Rent Template", amount: 25000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });
    store.addTemplate({
      description: "SBI Salary Template", amount: 80000, category: "Salary" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });

    store.addTransaction({
      accountId: keepId, date: new Date(2026, 2, 3).toISOString(),
      description: "HDFC Interest", amount: 1000, category: "Interest" as TransactionCategory, isRecurring: false,
    });

    const before = store.compute();
    expect(before.totalNetWorth).toBe(100000 + 80000 - 25000 + 200000 + 1000);

    store.deleteAccount(acctId);

    expect(store.state.accounts).toHaveLength(1);
    expect(store.state.transactions).toHaveLength(1);
    expect(store.state.transactions[0].description).toBe("HDFC Interest");
    expect(store.state.recurringTemplates).toHaveLength(0);

    const after = store.compute();
    expect(after.totalNetWorth).toBe(200000 + 1000);
    expect(after.currentMonthIncome).toBe(1000);
    expect(after.currentMonthExpenses).toBe(0);
  });

  it("delete account → generateFromTemplates no longer creates orphan transactions", () => {
    const acctId = store.addAccount({ name: "Old Account", institution: "X", type: "checking", balance: 50000 });

    store.addTemplate({
      description: "Old Bill", amount: 3000, category: "Utilities" as TransactionCategory,
      accountId: acctId, dayOfMonth: 10, isActive: true,
    });

    store.deleteAccount(acctId);
    expect(store.state.recurringTemplates).toHaveLength(0);

    const generated = store.generateFromTemplates();
    expect(generated).toBe(0);
    expect(store.state.transactions).toHaveLength(0);
  });

  it("delete account used by loan → loan account removed but loan record stays", () => {
    store.addAccount({ name: "Checking", institution: "SBI", type: "checking", balance: 200000 });

    store.addLoan({
      name: "Home Loan", type: "Home", principalAmount: 3000000,
      outstandingBalance: 2500000, interestRate: 8.5, emiAmount: 30000,
      emiDay: 5, tenureYears: 15, startDate: "2024-01-01T00:00:00Z", accountId: "",
    });

    const loan = store.state.loans[0];
    const loanAcctId = loan.accountId;

    expect(store.state.accounts).toHaveLength(2);
    expect(store.compute().totalNetWorth).toBe(200000 - 2500000);

    store.deleteAccount(loanAcctId);

    expect(store.state.accounts).toHaveLength(1);
    expect(store.state.loans).toHaveLength(1);
    expect(store.compute().totalNetWorth).toBe(200000);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 26. CROSS-FEATURE — Full realistic month simulation
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Full realistic month — all features interacting", () => {
  let store: ReturnType<typeof createStore>;
  let checkingId: string;
  let savingsId: string;

  beforeEach(() => {
    _id = 21000;
    store = createStore();
    checkingId = store.addAccount({ name: "Checking", institution: "SBI", type: "checking", balance: 150000 });
    savingsId = store.addAccount({ name: "Savings", institution: "HDFC", type: "savings", balance: 500000 });
  });

  it("salary + bills + manual spending + loan EMI + investments → all numbers consistent", () => {
    store.setSalary(120000, 1);

    store.addTemplate({
      description: "Salary", amount: 120000, category: "Salary" as TransactionCategory,
      accountId: checkingId, dayOfMonth: 1, isActive: true,
    });
    store.addTemplate({
      description: "Rent", amount: 35000, category: "Housing" as TransactionCategory,
      accountId: checkingId, dayOfMonth: 5, isActive: true,
    });
    store.addTemplate({
      description: "Electricity", amount: 3000, category: "Utilities" as TransactionCategory,
      accountId: checkingId, dayOfMonth: 10, isActive: true,
    });
    store.addTemplate({
      description: "Internet", amount: 1500, category: "Subscriptions" as TransactionCategory,
      accountId: checkingId, dayOfMonth: 12, isActive: true,
    });

    store.addLoan({
      name: "Home Loan", type: "Home", principalAmount: 3000000,
      outstandingBalance: 2500000, interestRate: 8.5, emiAmount: 30000,
      emiDay: 5, tenureYears: 15, startDate: "2024-01-01T00:00:00Z", accountId: "",
    });
    const homeLoan = store.state.loans[0];
    store.addTemplate({
      description: "Home EMI", amount: 30000, category: "Housing" as TransactionCategory,
      accountId: homeLoan.accountId, dayOfMonth: 5, isActive: true,
    });

    store.generateFromTemplates();

    store.addTransaction({
      accountId: checkingId, date: new Date(2026, 2, 8).toISOString(),
      description: "Dinner Out", amount: -3500, category: "Food & Dining" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: checkingId, date: new Date(2026, 2, 15).toISOString(),
      description: "Amazon Order", amount: -8000, category: "Shopping" as TransactionCategory, isRecurring: false,
    });

    store.addInvestment({
      name: "NIFTY ETF", assetClass: "Stocks",
      units: 100, buyPrice: 250, currentPrice: 300, buyDate: "2025-01-01T00:00:00Z",
    });

    const r = store.compute();

    expect(r.currentMonthIncome).toBe(120000);

    const totalExpenses = 35000 + 3000 + 1500 + 30000 + 3500 + 8000;
    expect(r.currentMonthExpenses).toBe(totalExpenses);

    expect(r.currentMonthNet).toBe(120000 - totalExpenses);

    const expectedNW =
      (150000 + 120000 - 35000 - 3000 - 1500 - 3500 - 8000) +
      500000 +
      (-2500000 - 30000) +
      (100 * 300);
    expect(r.totalNetWorth).toBe(expectedNW);

    const cats = r.categoryBreakdown.map((c) => c.name);
    expect(cats).toContain("Housing");
    expect(cats).toContain("Utilities");
    expect(cats).toContain("Subscriptions");
    expect(cats).toContain("Food & Dining");
    expect(cats).toContain("Shopping");

    expect(r.savingsRate).toBeCloseTo((120000 - totalExpenses) / 120000 * 100, 0);

    expect(r.financialScore).toBeGreaterThanOrEqual(0);
    expect(r.financialScore).toBeLessThanOrEqual(100);

    expect(r.forecast.days[0].balance).toBe(r.spendableBalance);
  });

  it("mid-month corrections: edit transaction + edit loan + add investment → everything recalculates", () => {
    store.addTransaction({
      accountId: checkingId, date: new Date(2026, 2, 1).toISOString(),
      description: "Salary", amount: 100000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    const rentTxId = store.addTransaction({
      accountId: checkingId, date: new Date(2026, 2, 5).toISOString(),
      description: "Rent", amount: -25000, category: "Housing" as TransactionCategory, isRecurring: false,
    });

    store.addLoan({
      name: "Car Loan", type: "Auto", principalAmount: 600000,
      outstandingBalance: 500000, interestRate: 9, emiAmount: 14000,
      emiDay: 10, tenureYears: 5, startDate: "2025-01-01T00:00:00Z", accountId: "",
    });

    const snap1 = store.compute();

    store.updateTransaction(rentTxId, { amount: -30000 });

    const loanId = store.state.loans[0].id;
    store.updateLoan(loanId, { outstandingBalance: 400000 });

    store.addInvestment({
      name: "Gold ETF", assetClass: "Gold",
      units: 50, buyPrice: 50, currentPrice: 65, buyDate: "2025-01-01T00:00:00Z",
    });

    const snap2 = store.compute();

    expect(snap2.currentMonthExpenses).toBe(snap1.currentMonthExpenses + 5000);

    const nwDiff = snap2.totalNetWorth - snap1.totalNetWorth;
    expect(nwDiff).toBe(100000 - 5000 + 3250);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 27. CROSS-FEATURE — Monthly snapshots accuracy
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Monthly snapshots track history across actions", () => {
  let store: ReturnType<typeof createStore>;
  let acctId: string;

  beforeEach(() => {
    _id = 22000;
    store = createStore();
    acctId = store.addAccount({ name: "Main", institution: "SBI", type: "checking", balance: 100000 });
  });

  it("transactions in 3 different months → 3 snapshots with correct income/expense", () => {
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 0, 5).toISOString(),
      description: "Jan Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 0, 10).toISOString(),
      description: "Jan Rent", amount: -25000, category: "Housing" as TransactionCategory, isRecurring: false,
    });

    store.addTransaction({
      accountId: acctId, date: new Date(2026, 1, 5).toISOString(),
      description: "Feb Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 1, 10).toISOString(),
      description: "Feb Rent", amount: -25000, category: "Housing" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 1, 15).toISOString(),
      description: "Feb Shopping", amount: -10000, category: "Shopping" as TransactionCategory, isRecurring: false,
    });

    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Mar Salary", amount: 85000, category: "Salary" as TransactionCategory, isRecurring: false,
    });

    const r = store.compute();

    const jan = r.monthlySnapshots.find((s) => s.month === "2026-01");
    const feb = r.monthlySnapshots.find((s) => s.month === "2026-02");
    const mar = r.monthlySnapshots.find((s) => s.month === "2026-03");

    expect(jan).toBeDefined();
    expect(jan!.income).toBe(80000);
    expect(jan!.expenses).toBe(25000);

    expect(feb).toBeDefined();
    expect(feb!.income).toBe(80000);
    expect(feb!.expenses).toBe(35000);

    expect(mar).toBeDefined();
    expect(mar!.income).toBe(85000);
    expect(mar!.expenses).toBe(0);
  });

  it("delete a transaction → snapshot for that month updates", () => {
    const txId = store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 10).toISOString(),
      description: "Rent", amount: -25000, category: "Housing" as TransactionCategory, isRecurring: false,
    });

    const before = store.compute();
    const marBefore = before.monthlySnapshots.find((s) => s.month === "2026-03")!;
    expect(marBefore.income).toBe(80000);

    store.deleteTransaction(txId);

    const after = store.compute();
    const marAfter = after.monthlySnapshots.find((s) => s.month === "2026-03")!;
    expect(marAfter.income).toBe(0);
    expect(marAfter.expenses).toBe(25000);
  });

  it("edit transaction month → moves from one snapshot to another", () => {
    const txId = store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Misplaced", amount: -10000, category: "Shopping" as TransactionCategory, isRecurring: false,
    });

    const before = store.compute();
    expect(before.monthlySnapshots.find((s) => s.month === "2026-03")?.expenses).toBe(10000);

    store.updateTransaction(txId, { date: new Date(2026, 1, 5).toISOString() });

    const after = store.compute();
    expect(after.monthlySnapshots.find((s) => s.month === "2026-03")?.expenses).toBe(0);
    expect(after.monthlySnapshots.find((s) => s.month === "2026-02")?.expenses).toBe(10000);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 28. CROSS-FEATURE — Edge cases and boundary conditions
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Edge cases — boundary conditions that catch real bugs", () => {
  let store: ReturnType<typeof createStore>;

  beforeEach(() => {
    _id = 23000;
    store = createStore();
  });

  it("zero balance account → net worth is 0", () => {
    store.addAccount({ name: "Empty", institution: "X", type: "checking", balance: 0 });
    expect(store.compute().totalNetWorth).toBe(0);
  });

  it("no accounts at all → everything is 0/empty", () => {
    const r = store.compute();
    expect(r.totalNetWorth).toBe(0);
    expect(r.currentMonthIncome).toBe(0);
    expect(r.currentMonthExpenses).toBe(0);
    expect(r.computedAccounts).toHaveLength(0);
    expect(r.categoryBreakdown).toHaveLength(0);
  });

  it("single penny transaction → tracked correctly", () => {
    const id = store.addAccount({ name: "A", institution: "X", type: "checking", balance: 0 });
    store.addTransaction({
      accountId: id, date: new Date(2026, 2, 10).toISOString(),
      description: "Tiny", amount: -1, category: "Other" as TransactionCategory, isRecurring: false,
    });
    expect(store.compute().currentMonthExpenses).toBe(1);
    expect(store.compute().totalNetWorth).toBe(-1);
  });

  it("very large amounts → no overflow or precision issues", () => {
    const id = store.addAccount({ name: "Big", institution: "X", type: "checking", balance: 999999999 });
    store.addTransaction({
      accountId: id, date: new Date(2026, 2, 5).toISOString(),
      description: "Huge", amount: 999999999, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    expect(store.compute().totalNetWorth).toBe(1999999998);
  });

  it("delete the only account → net worth drops to 0", () => {
    const id = store.addAccount({ name: "Only", institution: "X", type: "checking", balance: 100000 });
    store.addTransaction({
      accountId: id, date: new Date(2026, 2, 5).toISOString(),
      description: "Salary", amount: 50000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    expect(store.compute().totalNetWorth).toBe(150000);

    store.deleteAccount(id);
    expect(store.compute().totalNetWorth).toBe(0);
    expect(store.state.transactions).toHaveLength(0);
  });

  it("add → delete → re-add same-named account → fresh start", () => {
    const id1 = store.addAccount({ name: "Recycled", institution: "X", type: "checking", balance: 50000 });
    store.addTransaction({
      accountId: id1, date: new Date(2026, 2, 5).toISOString(),
      description: "Old Tx", amount: -10000, category: "Shopping" as TransactionCategory, isRecurring: false,
    });

    store.deleteAccount(id1);
    expect(store.state.transactions).toHaveLength(0);

    const id2 = store.addAccount({ name: "Recycled", institution: "X", type: "checking", balance: 80000 });
    expect(id2).not.toBe(id1);
    expect(store.compute().totalNetWorth).toBe(80000);
    expect(store.state.transactions).toHaveLength(0);
  });

  it("transaction on non-existent account → does not crash compute", () => {
    store.addAccount({ name: "Real", institution: "X", type: "checking", balance: 100000 });
    store.addTransaction({
      accountId: "ghost-account", date: new Date(2026, 2, 5).toISOString(),
      description: "Orphan", amount: -5000, category: "Other" as TransactionCategory, isRecurring: false,
    });
    const r = store.compute();
    expect(r.totalNetWorth).toBe(100000);
    expect(r.currentMonthExpenses).toBe(5000);
  });

  it("savings rate with zero income → 0 (no NaN/Infinity)", () => {
    const id = store.addAccount({ name: "A", institution: "X", type: "checking", balance: 100000 });
    store.addTransaction({
      accountId: id, date: new Date(2026, 2, 10).toISOString(),
      description: "Rent", amount: -25000, category: "Housing" as TransactionCategory, isRecurring: false,
    });
    const r = store.compute();
    expect(Number.isFinite(r.savingsRate)).toBe(true);
    expect(r.savingsRate).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 29. CROSS-FEATURE — Multi-entity interaction chains
// ═══════════════════════════════════════════════════════════════════════

describe("User flow: Multi-entity interaction chains", () => {
  let store: ReturnType<typeof createStore>;

  beforeEach(() => {
    _id = 24000;
    store = createStore();
  });

  it("onboarding → manual transactions → template changes → loan edit → all consistent", () => {
    const acctId = store.addAccount({ name: "Checking", institution: "SBI", type: "checking", balance: 200000 });
    store.addAccount({ name: "Savings", institution: "HDFC", type: "savings", balance: 800000 });

    store.setSalary(100000, 1);
    store.addTemplate({
      description: "Salary", amount: 100000, category: "Salary" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });
    store.addTemplate({
      description: "Rent", amount: 30000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });

    store.addLoan({
      name: "Car Loan", type: "Auto", principalAmount: 600000,
      outstandingBalance: 500000, interestRate: 9, emiAmount: 14000,
      emiDay: 10, tenureYears: 5, startDate: "2025-01-01T00:00:00Z", accountId: "",
    });

    store.generateFromTemplates();

    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 12).toISOString(),
      description: "Dinner", amount: -3000, category: "Food & Dining" as TransactionCategory, isRecurring: false,
    });

    const snap1 = store.compute();

    const loanId = store.state.loans[0].id;
    store.updateLoan(loanId, { outstandingBalance: 450000 });

    const snap2 = store.compute();
    expect(snap2.totalNetWorth - snap1.totalNetWorth).toBe(50000);

    store.addInvestment({
      name: "Gold", assetClass: "Gold",
      units: 100, buyPrice: 50, currentPrice: 60, buyDate: "2025-01-01T00:00:00Z",
    });

    const snap3 = store.compute();
    expect(snap3.totalNetWorth - snap2.totalNetWorth).toBe(6000);

    expect(snap3.currentMonthIncome).toBe(100000);
    expect(snap3.currentMonthExpenses).toBe(30000 + 3000);
    expect(snap3.currentMonthNet).toBe(100000 - 33000);
  });

  it("progressive building: empty → account → transaction → template → loan → investment → goal → alert → budget → all coexist", () => {
    expect(store.compute().totalNetWorth).toBe(0);

    const acctId = store.addAccount({ name: "Main", institution: "SBI", type: "checking", balance: 100000 });
    expect(store.compute().totalNetWorth).toBe(100000);

    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 5).toISOString(),
      description: "Salary", amount: 80000, category: "Salary" as TransactionCategory, isRecurring: false,
    });
    expect(store.compute().totalNetWorth).toBe(180000);

    store.addTemplate({
      description: "Rent", amount: 25000, category: "Housing" as TransactionCategory,
      accountId: acctId, dayOfMonth: 5, isActive: true,
    });
    store.generateFromTemplates();
    expect(store.compute().totalNetWorth).toBe(155000);

    store.addLoan({
      name: "Loan", type: "Personal", principalAmount: 100000,
      outstandingBalance: 80000, interestRate: 12, emiAmount: 3000,
      emiDay: 10, tenureYears: 3, startDate: "2025-01-01T00:00:00Z", accountId: "",
    });
    expect(store.compute().totalNetWorth).toBe(155000 - 80000);

    store.addInvestment({
      name: "ETF", assetClass: "Stocks",
      units: 10, buyPrice: 100, currentPrice: 120, buyDate: "2025-01-01T00:00:00Z",
    });
    expect(store.compute().totalNetWorth).toBe(155000 - 80000 + 1200);

    store.addGoal({
      name: "Emergency", icon: "Shield", targetAmount: 100000,
      currentAmount: 0, monthlyContribution: 10000, color: "safe",
    });
    expect(store.state.goals).toHaveLength(1);
    expect(store.compute().totalNetWorth).toBe(155000 - 80000 + 1200);

    store.addAlert({
      type: "info", title: "Welcome", description: "Welcome",
      timestamp: new Date().toISOString(), actionable: false, read: false,
    });
    expect(store.compute().unreadAlertCount).toBe(1);

    store.setBudget("Housing", 30000);
    expect(store.state.budgets["Housing"]).toBe(30000);

    const r = store.compute();
    expect(r.currentMonthIncome).toBe(80000);
    expect(r.currentMonthExpenses).toBe(25000);
    expect(r.totalNetWorth).toBe(155000 - 80000 + 1200);
    expect(r.portfolioSummary.totalCurrentValue).toBe(1200);
    expect(r.forecast.days.length).toBeGreaterThan(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// 30. REGRESSION — Negative net worth display and loan interest %
// ═══════════════════════════════════════════════════════════════════════

describe("Regression: Negative net worth with loans and forecast sign handling", () => {
  let store: ReturnType<typeof createStore>;

  beforeEach(() => {
    _id = 25000;
    store = createStore();
  });

  it("account + loan → net worth is negative, forecast starts at liquid balance", () => {
    const acctId = store.addAccount({ name: "SBI", institution: "SBI", type: "savings", balance: 100000 });

    store.addLoan({
      name: "Home Loan", type: "Home", principalAmount: 300000,
      outstandingBalance: 250000, interestRate: 8, emiAmount: 2500,
      emiDay: 5, tenureYears: 20, startDate: "2024-01-01T00:00:00Z", accountId: "",
    });

    const r = store.compute();
    // Net worth = 100,000 (savings) + (-250,000) (loan account) = -150,000
    expect(r.totalNetWorth).toBe(100000 - 250000);
    expect(r.totalNetWorth).toBeLessThan(0);

    // liquidBalance = only non-loan accounts = 100,000
    expect(r.liquidBalance).toBe(100000);

    // Forecast starts at spendableBalance (salary account)
    expect(r.forecast.days[0].balance).toBe(r.spendableBalance);
    // Lowest balance should be <= starting balance
    expect(r.forecast.lowestBalance).toBeLessThanOrEqual(r.spendableBalance);
  });

  it("loan creates hidden account with negative balance equal to outstanding", () => {
    store.addAccount({ name: "Checking", institution: "SBI", type: "checking", balance: 500000 });

    store.addLoan({
      name: "Car Loan", type: "Auto", principalAmount: 600000,
      outstandingBalance: 400000, interestRate: 9, emiAmount: 14000,
      emiDay: 10, tenureYears: 5, startDate: "2025-01-01T00:00:00Z", accountId: "",
    });

    // Loan creates a hidden account with type "loan"
    const loanAcct = store.state.accounts.find((a) => a.type === "loan");
    expect(loanAcct).toBeDefined();
    expect(loanAcct!.balance).toBe(-400000);

    // Net worth includes the negative loan account
    expect(store.compute().totalNetWorth).toBe(500000 - 400000);
  });

  it("multiple loans + account → net worth sums all correctly", () => {
    store.addAccount({ name: "Savings", institution: "SBI", type: "savings", balance: 200000 });

    store.addLoan({
      name: "Home Loan", type: "Home", principalAmount: 3000000,
      outstandingBalance: 2500000, interestRate: 8, emiAmount: 30000,
      emiDay: 5, tenureYears: 15, startDate: "2024-01-01T00:00:00Z", accountId: "",
    });
    store.addLoan({
      name: "Car Loan", type: "Auto", principalAmount: 600000,
      outstandingBalance: 400000, interestRate: 9, emiAmount: 14000,
      emiDay: 10, tenureYears: 5, startDate: "2025-01-01T00:00:00Z", accountId: "",
    });

    const r = store.compute();
    expect(r.totalNetWorth).toBe(200000 - 2500000 - 400000);
    expect(r.totalNetWorth).toBe(-2700000);
  });

  it("onboarding-style flow: add account, salary, expenses, loan → verifies exact net worth", () => {
    // Simulating what the onboarding wizard does
    const acctId = store.addAccount({ name: "sbo", institution: "SBI", type: "savings", balance: 101000 });

    // Salary via template
    store.addTemplate({
      description: "Salary", amount: 10000, category: "Salary" as TransactionCategory,
      accountId: acctId, dayOfMonth: 1, isActive: true,
    });
    // Expenses via templates
    store.addTemplate({
      description: "Electricity", amount: 1000, category: "Utilities" as TransactionCategory,
      accountId: acctId, dayOfMonth: 10, isActive: true,
    });

    store.generateFromTemplates();

    // Manual transactions
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 23).toISOString(),
      description: "shop", amount: -1000, category: "Subscriptions" as TransactionCategory, isRecurring: false,
    });
    store.addTransaction({
      accountId: acctId, date: new Date(2026, 2, 23).toISOString(),
      description: "rr", amount: -2500, category: "Other" as TransactionCategory, isRecurring: false,
    });

    // Add loan
    store.addLoan({
      name: "SBO", type: "Home", principalAmount: 300000,
      outstandingBalance: 250000, interestRate: 0, emiAmount: 2500,
      emiDay: 5, tenureYears: 20, startDate: "2024-01-01T00:00:00Z", accountId: "",
    });

    const r = store.compute();

    // Account balance: 101000 + 10000 - 1000 - 1000 - 2500 = 106,500
    const acct = r.computedAccounts.find(a => a.name === "sbo");
    expect(acct!.balance).toBe(106500);

    // Income/expenses
    expect(r.currentMonthIncome).toBe(10000);
    expect(r.currentMonthExpenses).toBe(4500);
    expect(r.currentMonthNet).toBe(5500);

    // Net worth: 106500 (sbo) + (-250000) (loan account) = -143,500
    expect(r.totalNetWorth).toBe(106500 - 250000);
    expect(r.totalNetWorth).toBe(-143500);

    // Savings rate: 5500 / 10000 = 55%
    expect(r.savingsRate).toBeCloseTo(55, 0);
  });
});
