import type { Transaction, MonthlySnapshot, CategoryBreakdown } from "./types";
import type { HealthScoreBreakdown } from "./compute";

export interface MonthReview {
  period: string;          // "March 2026" or "2025"
  periodKey: string;       // "2026-03" or "2025"
  type: "month" | "year";
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRatePct: number;
  transactionCount: number;
  avgDailySpend: number;
  topCategories: { name: string; amount: number; pct: number }[];
  largestExpense: { description: string; amount: number; date: string } | null;
  largestIncome: { description: string; amount: number; date: string } | null;
  // Month-over-month or year-over-year comparison
  incomeVsPrev: number;
  expensesVsPrev: number;
  // Monthly trend (for year view)
  monthlyTrend: { label: string; income: number; expenses: number }[];
  // Highlights
  highlights: string[];
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function computeTopCategories(txs: Transaction[]): MonthReview["topCategories"] {
  const expenses = txs.filter((t) => t.amount < 0);
  const totalExpenses = Math.abs(expenses.reduce((s, t) => s + t.amount, 0));
  const catMap = new Map<string, number>();
  for (const t of expenses) {
    catMap.set(t.category, (catMap.get(t.category) || 0) + Math.abs(t.amount));
  }
  return Array.from(catMap.entries())
    .map(([name, amount]) => ({ name, amount, pct: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);
}

function findLargest(txs: Transaction[], direction: "expense" | "income") {
  const filtered = direction === "expense"
    ? txs.filter((t) => t.amount < 0)
    : txs.filter((t) => t.amount > 0);
  if (filtered.length === 0) return null;
  const best = direction === "expense"
    ? filtered.reduce((min, t) => (t.amount < min.amount ? t : min))
    : filtered.reduce((max, t) => (t.amount > max.amount ? t : max));
  return { description: best.description, amount: Math.abs(best.amount), date: best.date };
}

function generateHighlights(review: Omit<MonthReview, "highlights">): string[] {
  const h: string[] = [];

  if (review.netSavings > 0) {
    h.push(`You saved ${review.savingsRatePct.toFixed(0)}% of your income — ${review.netSavings > review.totalIncome * 0.3 ? "outstanding" : "solid"} discipline.`);
  } else {
    h.push("You spent more than you earned this period. Review your biggest expenses for savings opportunities.");
  }

  if (review.expensesVsPrev < 0) {
    h.push(`Spending dropped by ${Math.abs(review.expensesVsPrev).toLocaleString()} compared to the previous period.`);
  } else if (review.expensesVsPrev > 0) {
    h.push(`Spending increased by ${review.expensesVsPrev.toLocaleString()} vs the previous period.`);
  }

  if (review.topCategories.length > 0 && review.topCategories[0].pct > 40) {
    h.push(`${review.topCategories[0].name} dominated your spending at ${review.topCategories[0].pct.toFixed(0)}%.`);
  }

  if (review.largestExpense && review.totalExpenses > 0 && review.largestExpense.amount > review.totalExpenses * 0.2) {
    h.push(`Your biggest expense was "${review.largestExpense.description}" at ${review.largestExpense.amount.toLocaleString()}.`);
  }

  if (review.transactionCount === 0) {
    return ["No transactions recorded for this period."];
  }

  return h.length > 0 ? h : ["Keep tracking to build richer insights."];
}

/**
 * Generate a monthly review for a specific month.
 */
export function generateMonthReview(
  transactions: Transaction[],
  year: number,
  month: number,
  prevMonthTxs: Transaction[],
): MonthReview {
  const monthStr = `${year}-${String(month + 1).padStart(2, "0")}`;
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0, 23, 59, 59);
  const days = daysInMonth(year, month);

  const monthTxs = transactions.filter((t) => {
    const d = new Date(t.date);
    return d >= start && d <= end;
  });

  const totalIncome = monthTxs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const totalExpenses = Math.abs(monthTxs.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0));
  const netSavings = totalIncome - totalExpenses;
  const savingsRatePct = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;

  const prevIncome = prevMonthTxs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const prevExpenses = Math.abs(prevMonthTxs.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0));

  const partial: Omit<MonthReview, "highlights"> = {
    period: `${MONTH_NAMES[month]} ${year}`,
    periodKey: monthStr,
    type: "month",
    totalIncome,
    totalExpenses,
    netSavings,
    savingsRatePct,
    transactionCount: monthTxs.length,
    avgDailySpend: totalExpenses / days,
    topCategories: computeTopCategories(monthTxs),
    largestExpense: findLargest(monthTxs, "expense"),
    largestIncome: findLargest(monthTxs, "income"),
    incomeVsPrev: totalIncome - prevIncome,
    expensesVsPrev: totalExpenses - prevExpenses,
    monthlyTrend: [],
  };

  return { ...partial, highlights: generateHighlights(partial) };
}

/**
 * Generate a yearly review.
 */
export function generateYearReview(
  transactions: Transaction[],
  year: number,
  prevYearTxs: Transaction[],
): MonthReview {
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31, 23, 59, 59);

  const yearTxs = transactions.filter((t) => {
    const d = new Date(t.date);
    return d >= start && d <= end;
  });

  const totalIncome = yearTxs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const totalExpenses = Math.abs(yearTxs.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0));
  const netSavings = totalIncome - totalExpenses;
  const savingsRatePct = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;

  const prevIncome = prevYearTxs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const prevExpenses = Math.abs(prevYearTxs.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0));

  // Monthly trend
  const monthlyTrend: MonthReview["monthlyTrend"] = [];
  for (let m = 0; m < 12; m++) {
    const mStart = new Date(year, m, 1);
    const mEnd = new Date(year, m + 1, 0, 23, 59, 59);
    const mTxs = yearTxs.filter((t) => {
      const d = new Date(t.date);
      return d >= mStart && d <= mEnd;
    });
    const mIncome = mTxs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const mExpenses = Math.abs(mTxs.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0));
    if (mIncome > 0 || mExpenses > 0) {
      monthlyTrend.push({ label: MONTH_NAMES[m].slice(0, 3), income: mIncome, expenses: mExpenses });
    }
  }

  const daysInYear = (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 366 : 365;

  const partial: Omit<MonthReview, "highlights"> = {
    period: `${year}`,
    periodKey: `${year}`,
    type: "year",
    totalIncome,
    totalExpenses,
    netSavings,
    savingsRatePct,
    transactionCount: yearTxs.length,
    avgDailySpend: totalExpenses / daysInYear,
    topCategories: computeTopCategories(yearTxs),
    largestExpense: findLargest(yearTxs, "expense"),
    largestIncome: findLargest(yearTxs, "income"),
    incomeVsPrev: totalIncome - prevIncome,
    expensesVsPrev: totalExpenses - prevExpenses,
    monthlyTrend,
  };

  return { ...partial, highlights: generateHighlights(partial) };
}

/**
 * Get available periods for review (months with transactions + years).
 */
export function getAvailablePeriods(transactions: Transaction[]): { label: string; key: string; type: "month" | "year" }[] {
  const monthSet = new Set<string>();
  const yearSet = new Set<number>();

  for (const tx of transactions) {
    const d = new Date(tx.date);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthSet.add(monthKey);
    yearSet.add(d.getFullYear());
  }

  const periods: { label: string; key: string; type: "month" | "year" }[] = [];

  // Months in reverse chronological order
  const months = Array.from(monthSet).sort((a, b) => b.localeCompare(a));
  for (const m of months) {
    const [y, mo] = m.split("-").map(Number);
    periods.push({ label: `${MONTH_NAMES[mo - 1]} ${y}`, key: m, type: "month" });
  }

  // Years (only if > 1 month of data in that year)
  const sortedYears = Array.from(yearSet).sort((a, b) => b - a);
  for (const y of sortedYears) {
    const yearMonths = months.filter((m) => m.startsWith(`${y}-`));
    if (yearMonths.length >= 2) {
      periods.push({ label: `Year ${y}`, key: `${y}`, type: "year" });
    }
  }

  return periods;
}
