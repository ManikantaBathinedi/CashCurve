/**
 * Pure computation engine — extracted from store.tsx useMemo for testing.
 * All derived financial values are computed here from raw state.
 */
import type {
  Account,
  Transaction,
  MonthlySnapshot,
  CategoryBreakdown,
  Forecast,
  ForecastDay,
  InvestmentHolding,
  PortfolioSummary,
} from "./types";
import type { RecurringTemplate } from "./csv-parser";

// ── Category/Asset colors ──
const CATEGORY_COLORS: Record<string, string> = {
  Housing: "oklch(0.52 0.24 264)",
  "Food & Dining": "oklch(0.72 0.19 163)",
  Transport: "oklch(0.80 0.16 75)",
  Fuel: "oklch(0.75 0.18 60)",
  Shopping: "oklch(0.62 0.26 304)",
  Subscriptions: "oklch(0.68 0.22 25)",
  Utilities: "oklch(0.58 0.15 230)",
  Healthcare: "oklch(0.70 0.16 340)",
  Medicines: "oklch(0.65 0.20 350)",
  Insurance: "oklch(0.60 0.14 220)",
  "Personal Care": "oklch(0.74 0.16 320)",
  "EMI / Loan": "oklch(0.55 0.22 15)",
  Entertainment: "oklch(0.72 0.20 45)",
  Education: "oklch(0.56 0.20 280)",
  Salary: "oklch(0.70 0.20 145)",
  Freelance: "oklch(0.65 0.18 180)",
  Dividends: "oklch(0.68 0.16 100)",
  Interest: "oklch(0.72 0.14 200)",
  "Rental Income": "oklch(0.60 0.20 250)",
  "Other Income": "oklch(0.66 0.12 165)",
  Other: "oklch(0.55 0.04 265)",
};

const ASSET_CLASS_COLORS: Record<string, string> = {
  Stocks: "oklch(0.55 0.24 260)",
  "Mutual Funds": "oklch(0.72 0.19 163)",
  Gold: "oklch(0.78 0.18 80)",
  Silver: "oklch(0.70 0.04 265)",
  "Fixed Deposit": "oklch(0.62 0.22 310)",
  Bonds: "oklch(0.68 0.18 30)",
  Crypto: "oklch(0.58 0.28 295)",
  "Real Estate": "oklch(0.65 0.16 185)",
  Other: "oklch(0.55 0.04 265)",
};

// ── Helpers ──
export function monthKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(key: string) {
  const [y, m] = key.split("-");
  return new Date(Number(y), Number(m) - 1).toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
  });
}

// ── Health Score types ──
export interface HealthScoreFactor {
  label: string;
  score: number;   // 0-20
  max: 20;
  tip: string;
}

export interface HealthScoreBreakdown {
  total: number;           // 0-100
  grade: "A" | "B" | "C" | "D" | "F";
  factors: HealthScoreFactor[];
}

// ── Input shape ──
export interface ComputeInput {
  accounts: Account[];
  transactions: Transaction[];
  investments: InvestmentHolding[];
  alerts: { id: string; read: boolean }[];
  recurringTemplates: RecurringTemplate[];
  salarySettings: { enabled: boolean; amount: number; dayOfMonth: number };
  budgets?: Record<string, number>;
  /** Override "now" for deterministic testing */
  now?: Date;
}

// ── Output shape ──
export interface ComputeOutput {
  computedAccounts: Account[];
  totalNetWorth: number;
  liquidBalance: number;
  spendableBalance: number;
  portfolioSummary: PortfolioSummary;
  avgMonthlyExpenses: number;
  avgMonthlyIncome: number;
  monthlySnapshots: MonthlySnapshot[];
  currentMonthIncome: number;
  currentMonthExpenses: number;
  currentMonthNet: number;
  lastMonthIncome: number;
  lastMonthExpenses: number;
  savingsRate: number;
  lastMonthSavingsRate: number;
  dailyAvgSpend: number;
  lastMonthDailyAvgSpend: number;
  runwayMonths: number;
  financialScore: number;
  healthBreakdown: HealthScoreBreakdown;
  categoryBreakdown: CategoryBreakdown[];
  currentMonthTransactions: Transaction[];
  recurringTotal: number;
  recurringCount: number;
  unreadAlertCount: number;
  upcomingBills7Days: number;
  forecast: Forecast;
  hasLoggedIncomeThisMonth: boolean;
  expectedMonthlyIncome: number;
  salaryDay: number;
}

export function computeHealthScore(opts: {
  savingsRate: number;
  emergencyFundBalance: number;
  hasSavingsAccounts: boolean;
  avgMonthlyExpenses: number;
  debtBalance: number;
  avgMonthlyIncome: number;
  budgets: Record<string, number>;
  categorySpending: Map<string, number>;
  investmentValue: number;
  liquidBalance: number;
}): HealthScoreBreakdown {
  const { savingsRate, emergencyFundBalance, hasSavingsAccounts, avgMonthlyExpenses, debtBalance, avgMonthlyIncome, budgets, categorySpending, investmentValue, liquidBalance } = opts;

  // Factor 1: Savings Rate (0-20)
  const savingsScore = Math.min(Math.max(savingsRate, 0) / 20 * 20, 20);
  const savingsTip = savingsRate >= 20 ? "Great savings habit!" : savingsRate >= 10 ? "Try to push toward 20%." : "Aim to save at least 10% of income.";

  // Factor 2: Emergency Fund (0-20)
  // Uses savings accounts when available, falls back to positive checking balances
  // Credit cards and loans are always excluded
  const emergencyMonths = avgMonthlyExpenses > 0 ? Math.max(emergencyFundBalance, 0) / avgMonthlyExpenses : 0;
  const runwayScore = Math.min(emergencyMonths / 6 * 20, 20);
  const runwayTip = emergencyMonths >= 6
    ? (hasSavingsAccounts ? "Solid emergency fund!" : "Great cushion! Consider a dedicated savings account.")
    : emergencyMonths >= 3
      ? (hasSavingsAccounts ? "Build toward 6 months of expenses." : "Good start — a savings account helps earmark this.")
      : (hasSavingsAccounts ? "Keep building your emergency buffer." : "Start with a savings account for emergencies.");

  // Factor 3: Debt-to-Income Ratio (0-20)
  const dti = avgMonthlyIncome > 0 ? Math.abs(debtBalance) / (avgMonthlyIncome * 12) : 0;
  const debtScore = Math.max(20 - dti * 20, 0);
  const debtTip = dti <= 0.1 ? "Very low debt — excellent!" : dti <= 0.35 ? "Debt is manageable." : "High debt — focus on paying it down.";

  // Factor 4: Budget Discipline (0-20)
  const budgetKeys = Object.keys(budgets);
  let budgetScore = 20;
  let budgetTip = "Set budgets to track discipline.";
  if (budgetKeys.length > 0) {
    let underCount = 0;
    for (const cat of budgetKeys) {
      const spent = categorySpending.get(cat) ?? 0;
      if (spent <= budgets[cat]) underCount++;
    }
    budgetScore = (underCount / budgetKeys.length) * 20;
    const pct = Math.round((underCount / budgetKeys.length) * 100);
    budgetTip = pct === 100 ? "All budgets on track!" : pct >= 70 ? `${pct}% of budgets on track.` : `Only ${pct}% of budgets met — review spending.`;
  }

  // Factor 5: Investment Allocation (0-20)
  const netAssets = Math.max(liquidBalance + investmentValue, 1);
  const investPct = investmentValue / netAssets * 100;
  const investScore = Math.min(investPct / 30 * 20, 20);
  const investTip = investPct >= 30 ? "Well-diversified portfolio!" : investPct >= 10 ? "Growing nicely — keep investing." : "Consider starting to invest regularly.";

  const total = Math.round(Math.min(Math.max(savingsScore + runwayScore + debtScore + budgetScore + investScore, 0), 100));

  const grade: HealthScoreBreakdown["grade"] =
    total >= 80 ? "A" : total >= 60 ? "B" : total >= 40 ? "C" : total >= 20 ? "D" : "F";

  return {
    total,
    grade,
    factors: [
      { label: "Savings Rate", score: Math.round(savingsScore), max: 20, tip: savingsTip },
      { label: "Emergency Fund", score: Math.round(runwayScore), max: 20, tip: runwayTip },
      { label: "Debt Management", score: Math.round(debtScore), max: 20, tip: debtTip },
      { label: "Budget Discipline", score: Math.round(budgetScore), max: 20, tip: budgetTip },
      { label: "Investment Health", score: Math.round(investScore), max: 20, tip: investTip },
    ],
  };
}

export function computeAll(input: ComputeInput): ComputeOutput {
  const {
    accounts,
    transactions,
    investments,
    alerts,
    recurringTemplates,
    salarySettings,
  } = input;
  const now = input.now ?? new Date();
  const thisMonthKey = monthKey(now.toISOString());
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthKey = monthKey(lastMonth.toISOString());
  const daysInCurrentMonth = now.getDate();

  // ── Ledger balances ──
  const txnSumByAccount = new Map<string, number>();
  for (const t of transactions) {
    if (t.accountId) {
      txnSumByAccount.set(
        t.accountId,
        (txnSumByAccount.get(t.accountId) ?? 0) + t.amount
      );
    }
  }
  const computedAccounts: Account[] = accounts.map((a) => ({
    ...a,
    balance: a.balance + (txnSumByAccount.get(a.id) ?? 0),
  }));

  // Filter out transfers
  const financialTx = transactions.filter((t) => t.category !== "Transfer");

  const thisMonthTx = financialTx.filter(
    (t) => monthKey(t.date) === thisMonthKey
  );
  const lastMonthTx = financialTx.filter(
    (t) => monthKey(t.date) === lastMonthKey
  );

  const currentMonthIncome = thisMonthTx
    .filter((t) => t.amount > 0)
    .reduce((s, t) => s + t.amount, 0);
  const currentMonthExpenses = Math.abs(
    thisMonthTx.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0)
  );
  const currentMonthNet = currentMonthIncome - currentMonthExpenses;

  const lastMonthIncome = lastMonthTx
    .filter((t) => t.amount > 0)
    .reduce((s, t) => s + t.amount, 0);
  const lastMonthExpenses = Math.abs(
    lastMonthTx.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0)
  );

  const savingsRate =
    currentMonthIncome > 0
      ? ((currentMonthIncome - currentMonthExpenses) / currentMonthIncome) * 100
      : 0;
  const lastMonthSavingsRate =
    lastMonthIncome > 0
      ? ((lastMonthIncome - lastMonthExpenses) / lastMonthIncome) * 100
      : 0;

  const dailyAvgSpend =
    daysInCurrentMonth > 0
      ? Math.round(currentMonthExpenses / daysInCurrentMonth)
      : 0;
  const lastMonthDays = new Date(
    lastMonth.getFullYear(),
    lastMonth.getMonth() + 1,
    0
  ).getDate();
  const lastMonthDailyAvgSpend =
    lastMonthDays > 0 ? Math.round(lastMonthExpenses / lastMonthDays) : 0;

  const totalNetWorth =
    computedAccounts.reduce((s, a) => s + a.balance, 0) +
    investments.reduce((s, h) => s + h.currentPrice * h.units, 0);

  // Liquid balance = spendable accounts only (exclude loan accounts)
  const liquidBalance =
    computedAccounts.filter((a) => a.type !== "loan").reduce((s, a) => s + a.balance, 0);

  // Spendable balance = salary (checking) account, fallback to savings
  const spendableAccount =
    computedAccounts.find((a) => a.type === "checking") ??
    computedAccounts.find((a) => a.type === "savings");
  const spendableBalance = spendableAccount?.balance ?? liquidBalance;

  // Distinct-month averaging
  const expenseMonths =
    new Set(
      financialTx.filter((t) => t.amount < 0).map((t) => monthKey(t.date))
    ).size || 1;
  const avgMonthlyExpenses =
    financialTx.length > 0
      ? Math.abs(
          financialTx
            .filter((t) => t.amount < 0)
            .reduce((s, t) => s + t.amount, 0)
        ) / expenseMonths
      : 1;
  const incomeMonths =
    new Set(
      financialTx.filter((t) => t.amount > 0).map((t) => monthKey(t.date))
    ).size || 1;
  const avgMonthlyIncome =
    financialTx.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0) /
    incomeMonths;

  const runwayMonths =
    avgMonthlyExpenses > 0
      ? Math.round((Math.max(spendableBalance, 0) / avgMonthlyExpenses) * 10) / 10
      : 0;

  // Financial score — rich 5-factor breakdown
  const debtBalance = computedAccounts
    .filter((a) => a.balance < 0)
    .reduce((s, a) => s + a.balance, 0);
  const catSpendingMap = new Map<string, number>();
  thisMonthTx
    .filter((t) => t.amount < 0)
    .forEach((t) => catSpendingMap.set(t.category, (catSpendingMap.get(t.category) ?? 0) + Math.abs(t.amount)));

  // Emergency fund: savings accounts preferred, fall back to positive checking if no savings
  const savingsAccounts = computedAccounts.filter((a) => a.type === "savings");
  const hasSavingsAccounts = savingsAccounts.length > 0;
  const emergencyFundBalance = hasSavingsAccounts
    ? savingsAccounts.reduce((s, a) => s + a.balance, 0)
    : computedAccounts
        .filter((a) => a.type === "checking" && a.balance > 0)
        .reduce((s, a) => s + a.balance, 0);

  const healthBreakdown = computeHealthScore({
    savingsRate,
    emergencyFundBalance,
    hasSavingsAccounts,
    avgMonthlyExpenses,
    debtBalance,
    avgMonthlyIncome,
    budgets: input.budgets ?? {},
    categorySpending: catSpendingMap,
    investmentValue: investments.reduce((s, h) => s + h.currentPrice * h.units, 0),
    liquidBalance,
  });
  const financialScore = healthBreakdown.total;

  // Monthly snapshots
  const monthlySnapshots: MonthlySnapshot[] = [];
  const earliestTx =
    financialTx.length > 0
      ? financialTx.reduce(
          (earliest, t) => (t.date < earliest ? t.date : earliest),
          financialTx[0].date
        )
      : null;
  const snapshotMonths = earliestTx
    ? Math.max(
        6,
        (now.getFullYear() - new Date(earliestTx).getFullYear()) * 12 +
          now.getMonth() -
          new Date(earliestTx).getMonth() +
          1
      )
    : 6;
  for (let i = snapshotMonths - 1; i >= 0; i--) {
    const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = monthKey(m.toISOString());
    const mTx = financialTx.filter((t) => monthKey(t.date) === key);
    const inc = mTx.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const exp = Math.abs(
      mTx.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0)
    );
    monthlySnapshots.push({
      month: key,
      label: monthLabel(key),
      income: inc,
      expenses: exp,
      net: inc - exp,
    });
  }

  // Category breakdown
  const catMap = new Map<string, number>();
  thisMonthTx
    .filter((t) => t.amount < 0)
    .forEach((t) => {
      catMap.set(t.category, (catMap.get(t.category) || 0) + Math.abs(t.amount));
    });
  const categoryBreakdown: CategoryBreakdown[] = Array.from(catMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({
      name: name as CategoryBreakdown["name"],
      value,
      pct:
        currentMonthExpenses > 0
          ? Math.round((value / currentMonthExpenses) * 100)
          : 0,
      color: CATEGORY_COLORS[name] || CATEGORY_COLORS.Other,
    }));

  const currentMonthTransactions = transactions
    .filter((t) => monthKey(t.date) === thisMonthKey)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const recurringTx = thisMonthTx.filter(
    (t) => t.isRecurring && t.amount < 0
  );
  const recurringTotal = Math.abs(
    recurringTx.reduce((s, t) => s + t.amount, 0)
  );
  const recurringCount = recurringTx.length;

  const unreadAlertCount = alerts.filter((a) => !a.read).length;
  const upcomingBills7Days = Math.round(recurringTotal * 0.25);

  // ── Portfolio Summary ──
  const totalInvested = investments.reduce(
    (s, h) => s + h.buyPrice * h.units,
    0
  );
  const totalCurrentValue = investments.reduce(
    (s, h) => s + h.currentPrice * h.units,
    0
  );
  const totalGainLoss = totalCurrentValue - totalInvested;
  const totalGainLossPct =
    totalInvested > 0 ? (totalGainLoss / totalInvested) * 100 : 0;

  const classMap = new Map<string, number>();
  for (const h of investments) {
    const val = h.currentPrice * h.units;
    classMap.set(h.assetClass, (classMap.get(h.assetClass) || 0) + val);
  }
  const allocationByClass = Array.from(classMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({
      name: name as PortfolioSummary["allocationByClass"][number]["name"],
      value,
      pct:
        totalCurrentValue > 0
          ? Math.round((value / totalCurrentValue) * 100)
          : 0,
      color: ASSET_CLASS_COLORS[name] || ASSET_CLASS_COLORS.Other,
    }));

  const portfolioSummary: PortfolioSummary = {
    totalInvested,
    totalCurrentValue,
    totalGainLoss,
    totalGainLossPct,
    allocationByClass,
  };

  // ── 30-Day Forecast ──
  const FORECAST_DAYS = 30;
  const BUFFER_THRESHOLD = avgMonthlyExpenses * 0.25;

  const autoGenDays = new Set(
    transactions
      .filter((t) => t.isRecurring && monthKey(t.date) === thisMonthKey)
      .map((t) => new Date(t.date).getDate())
  );
  const INCOME_CATS = new Set(["Salary", "Freelance", "Dividends", "Interest", "Rental Income", "Other Income"]);
  const recurringByDay = new Map<
    number,
    { description: string; amount: number }[]
  >();
  for (const tmpl of recurringTemplates.filter((t) => t.isActive)) {
    // Income templates are handled by salarySettings in the forecast; skip them here
    if (INCOME_CATS.has(tmpl.category)) continue;
    const day = Math.min(tmpl.dayOfMonth, 28);
    const list = recurringByDay.get(day) || [];
    list.push({
      description: tmpl.description,
      amount: -Math.abs(tmpl.amount),
    });
    recurringByDay.set(day, list);
  }

  let salaryDay: number;
  let expectedMonthlyIncome: number;

  if (salarySettings.enabled && salarySettings.amount > 0) {
    salaryDay = salarySettings.dayOfMonth;
    expectedMonthlyIncome = salarySettings.amount;
  } else {
    const salaryDays = financialTx
      .filter((t) => t.amount > 0 && t.category === "Salary")
      .map((t) => new Date(t.date).getDate());
    salaryDay =
      salaryDays.length > 0
        ? (() => {
            const freq = new Map<number, number>();
            salaryDays.forEach((d) => freq.set(d, (freq.get(d) || 0) + 1));
            let maxDay = 1,
              maxCount = 0;
            freq.forEach((count, day) => {
              if (count > maxCount) {
                maxCount = count;
                maxDay = day;
              }
            });
            return maxDay;
          })()
        : 1;
    expectedMonthlyIncome =
      financialTx.length > 0
        ? financialTx
            .filter((t) => t.amount > 0)
            .reduce((s, t) => s + t.amount, 0) / incomeMonths
        : 0;
  }

  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const thisMonthSalaryTx = financialTx.filter((t) => {
    if (t.amount <= 0 || t.category !== "Salary") return false;
    const d = new Date(t.date);
    return d >= thisMonthStart && d <= thisMonthEnd;
  });
  const actualSalaryThisMonth = thisMonthSalaryTx.reduce(
    (s, t) => s + t.amount,
    0
  );
  const hasLoggedIncomeThisMonth = thisMonthSalaryTx.length > 0;
  const currentMonthIncomeToUse = hasLoggedIncomeThisMonth
    ? actualSalaryThisMonth
    : expectedMonthlyIncome;

  const monthlyInvestmentOutflow = investments
    .filter((h) => h.monthlyContribution && h.monthlyContribution > 0)
    .reduce((s, h) => s + (h.monthlyContribution ?? 0), 0);

  const totalRecurringMonthly = recurringTemplates
    .filter((t) => t.isActive)
    .reduce((s, t) => s + Math.abs(t.amount), 0);
  const dailyDiscretionary = Math.max(
    (avgMonthlyExpenses - totalRecurringMonthly) / 30,
    0
  );

  const forecastDays: ForecastDay[] = [];
  let runningBalance = spendableBalance;
  let lowest = { balance: spendableBalance, index: 0 };
  const todayDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  for (let i = 0; i < FORECAST_DAYS; i++) {
    const d = new Date(
      todayDate.getFullYear(),
      todayDate.getMonth(),
      todayDate.getDate() + i
    );
    const dom = d.getDate();
    const events: string[] = [];

    const isSameMonth =
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    let creditSalary = false;
    if (dom === salaryDay) {
      if (isSameMonth) {
        if (!hasLoggedIncomeThisMonth) {
          creditSalary = true;
        }
      } else {
        creditSalary = expectedMonthlyIncome > 0;
      }
    }

    if (creditSalary) {
      const incomeAmount = isSameMonth
        ? currentMonthIncomeToUse
        : expectedMonthlyIncome;
      runningBalance += incomeAmount;
      events.push("Salary");
    }

    const bills = recurringByDay.get(dom);
    if (bills && !(isSameMonth && autoGenDays.has(dom))) {
      for (const bill of bills) {
        runningBalance += bill.amount;
        events.push(bill.description);
      }
    }

    if (dom === 1 && monthlyInvestmentOutflow > 0) {
      runningBalance -= monthlyInvestmentOutflow;
      events.push("Investments (SIP)");
    }

    if (i > 0) {
      runningBalance -= dailyDiscretionary;
    }

    const dayEntry: ForecastDay = {
      date: d.toISOString().split("T")[0],
      dayLabel: d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      balance: Math.round(runningBalance),
      events,
      isToday: i === 0,
      isSalaryDay: creditSalary,
      isLowPoint: false,
    };
    forecastDays.push(dayEntry);

    if (runningBalance < lowest.balance) {
      lowest = { balance: runningBalance, index: i };
    }
  }

  if (forecastDays.length > 0) {
    forecastDays[lowest.index].isLowPoint = true;
  }

  const firstRiskDay = forecastDays.find(
    (d) => d.balance < BUFFER_THRESHOLD
  );
  const safeUntilDate = firstRiskDay?.date ?? null;
  const safeUntilLabel = firstRiskDay?.dayLabel ?? "30+ days";
  const daysUntilRisk = firstRiskDay
    ? Math.max(
        0,
        Math.round(
          (new Date(firstRiskDay.date).getTime() - todayDate.getTime()) /
            86400000
        )
      )
    : 31;

  let riskWindow: { start: string; end: string } | null = null;
  let riskWindowLabel = "None";
  const riskDays = forecastDays.filter(
    (d) => d.balance < BUFFER_THRESHOLD
  );
  if (riskDays.length > 0) {
    riskWindow = {
      start: riskDays[0].date,
      end: riskDays[riskDays.length - 1].date,
    };
    riskWindowLabel =
      riskDays.length === 1
        ? riskDays[0].dayLabel
        : `${riskDays[0].dayLabel} – ${riskDays[riskDays.length - 1].dayLabel}`;
  }

  const lastDayOfMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0
  ).getDate();
  const daysLeftInMonth = lastDayOfMonth - now.getDate();
  const endOfMonthEntry =
    forecastDays[Math.min(daysLeftInMonth, FORECAST_DAYS - 1)];
  const endOfMonthBalance = endOfMonthEntry?.balance ?? spendableBalance;

  const bufferStatus: "healthy" | "tight" | "risky" =
    lowest.balance >= BUFFER_THRESHOLD * 2
      ? "healthy"
      : lowest.balance >= BUFFER_THRESHOLD
      ? "tight"
      : "risky";

  const forecast: Forecast = {
    days: forecastDays,
    safeUntilDate,
    safeUntilLabel,
    daysUntilRisk,
    lowestBalance: Math.round(lowest.balance),
    lowestDate:
      forecastDays[lowest.index]?.date ??
      todayDate.toISOString().split("T")[0],
    lowestDateLabel: forecastDays[lowest.index]?.dayLabel ?? "Today",
    endOfMonthBalance: Math.round(endOfMonthBalance),
    riskWindow,
    riskWindowLabel,
    bufferStatus,
  };

  return {
    computedAccounts,
    totalNetWorth,
    liquidBalance,
    spendableBalance,
    portfolioSummary,
    avgMonthlyExpenses,
    avgMonthlyIncome,
    monthlySnapshots,
    currentMonthIncome,
    currentMonthExpenses,
    currentMonthNet,
    lastMonthIncome,
    lastMonthExpenses,
    savingsRate,
    lastMonthSavingsRate,
    dailyAvgSpend,
    lastMonthDailyAvgSpend,
    runwayMonths,
    financialScore,
    healthBreakdown,
    categoryBreakdown,
    currentMonthTransactions,
    recurringTotal,
    recurringCount,
    unreadAlertCount,
    upcomingBills7Days,
    forecast,
    hasLoggedIncomeThisMonth,
    expectedMonthlyIncome,
    salaryDay,
  };
}
