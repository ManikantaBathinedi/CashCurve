import type { Transaction, CategoryBreakdown } from "./types";

export interface WeeklyDigest {
  id: string;
  weekStart: string; // ISO date (Monday)
  weekEnd: string;   // ISO date (Sunday)
  weekLabel: string; // "Mar 17 – 23, 2026"
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  transactionCount: number;
  avgDailySpend: number;
  topCategories: { name: string; amount: number; pct: number }[];
  largestExpense: { description: string; amount: number; date: string } | null;
  incomeVsLastWeek: number; // delta
  expensesVsLastWeek: number; // delta
  savingsRatePct: number;
  insight: string; // auto-generated one-liner
}

/** Get the Monday 00:00 of the week containing `date` */
function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sun
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function toDateKey(d: Date): string {
  return d.toISOString().split("T")[0];
}

function formatWeekLabel(start: Date, end: Date): string {
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  const s = start.toLocaleDateString("en-US", opts);
  const e = end.toLocaleDateString("en-US", { ...opts, year: "numeric" });
  return `${s} – ${e}`;
}

function generateInsight(digest: Omit<WeeklyDigest, "insight" | "id">): string {
  if (digest.transactionCount === 0) return "No transactions this week.";

  const parts: string[] = [];

  if (digest.netSavings > 0) {
    parts.push(`You saved ${digest.savingsRatePct.toFixed(0)}% of your income`);
  } else if (digest.totalIncome > 0) {
    parts.push("You spent more than you earned this week");
  }

  if (digest.expensesVsLastWeek < -100) {
    parts.push("spending dropped vs last week");
  } else if (digest.expensesVsLastWeek > 100) {
    parts.push("spending increased vs last week");
  }

  if (digest.topCategories.length > 0) {
    parts.push(`top spend: ${digest.topCategories[0].name}`);
  }

  return parts.length > 0 ? parts.join(" · ") + "." : "Keep tracking to build richer insights.";
}

/**
 * Generate weekly digests from a list of transactions.
 * Returns digests in reverse chronological order (most recent first).
 * Only generates digests for completed weeks (not the current partial week).
 */
export function generateWeeklyDigests(
  transactions: Transaction[],
  maxWeeks: number = 12,
): WeeklyDigest[] {
  if (transactions.length === 0) return [];

  const today = new Date();
  const thisMonday = getMonday(today);

  // Group transactions by week (keyed by Monday date)
  const weekMap = new Map<string, Transaction[]>();

  for (const tx of transactions) {
    const txDate = new Date(tx.date);
    const monday = getMonday(txDate);

    // Skip current (incomplete) week
    if (monday.getTime() >= thisMonday.getTime()) continue;

    const key = toDateKey(monday);
    const list = weekMap.get(key) || [];
    list.push(tx);
    weekMap.set(key, list);
  }

  // Sort weeks descending
  const sortedWeeks = Array.from(weekMap.keys()).sort((a, b) => b.localeCompare(a));
  const weeksToProcess = sortedWeeks.slice(0, maxWeeks);

  const digests: WeeklyDigest[] = [];
  let prevIncome = 0;
  let prevExpenses = 0;

  // Process in chronological order so we can compute deltas
  for (const weekKey of [...weeksToProcess].reverse()) {
    const txs = weekMap.get(weekKey)!;
    const start = new Date(weekKey + "T00:00:00");
    const end = new Date(start);
    end.setDate(end.getDate() + 6);

    const totalIncome = txs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const totalExpenses = Math.abs(txs.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0));
    const netSavings = totalIncome - totalExpenses;
    const savingsRatePct = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;

    // Top spending categories
    const catMap = new Map<string, number>();
    for (const tx of txs) {
      if (tx.amount < 0) {
        const cur = catMap.get(tx.category) || 0;
        catMap.set(tx.category, cur + Math.abs(tx.amount));
      }
    }
    const topCategories = Array.from(catMap.entries())
      .map(([name, amount]) => ({ name, amount, pct: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0 }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);

    // Largest single expense
    const expenses = txs.filter((t) => t.amount < 0);
    const largest = expenses.length > 0
      ? expenses.reduce((max, t) => (t.amount < max.amount ? t : max))
      : null;

    const incomeVsLastWeek = totalIncome - prevIncome;
    const expensesVsLastWeek = totalExpenses - prevExpenses;

    const partial: Omit<WeeklyDigest, "insight" | "id"> = {
      weekStart: toDateKey(start),
      weekEnd: toDateKey(end),
      weekLabel: formatWeekLabel(start, end),
      totalIncome,
      totalExpenses,
      netSavings,
      transactionCount: txs.length,
      avgDailySpend: totalExpenses / 7,
      topCategories,
      largestExpense: largest ? { description: largest.description, amount: Math.abs(largest.amount), date: largest.date } : null,
      incomeVsLastWeek,
      expensesVsLastWeek,
      savingsRatePct,
    };

    digests.push({
      ...partial,
      id: `digest-${weekKey}`,
      insight: generateInsight(partial),
    });

    prevIncome = totalIncome;
    prevExpenses = totalExpenses;
  }

  // Return most recent first
  return digests.reverse();
}
