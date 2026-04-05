import type { Transaction } from "./types";

export type ChallengeStatus = "active" | "completed" | "failed";
export type ChallengeDifficulty = "easy" | "medium" | "hard";

export interface Challenge {
  id: string;
  title: string;
  description: string;
  icon: string; // lucide icon name
  difficulty: ChallengeDifficulty;
  progress: number; // 0-100
  target: number;
  current: number;
  unit: string; // "days", "₹", "%", etc.
  status: ChallengeStatus;
  streak?: number; // for streak-based challenges
  tip: string;
}

/** Get ISO date key YYYY-MM-DD */
function dateKey(d: Date): string {
  return d.toISOString().split("T")[0];
}

function daysInCurrentMonth(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

function startOfMonth(): Date {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

function dayOfMonth(): number {
  return new Date().getDate();
}

/**
 * Generate challenges based on the user's actual financial data.
 * All challenges are auto-evaluated — no user opt-in needed.
 */
export function generateChallenges(
  transactions: Transaction[],
  currencySymbol: string,
  avgMonthlyExpenses: number,
  savingsRate: number,
  healthScore: number,
): Challenge[] {
  const now = new Date();
  const thisMonthStart = startOfMonth();
  const currentDay = dayOfMonth();
  const totalDays = daysInCurrentMonth();

  // This month's transactions
  const monthTx = transactions.filter((t) => new Date(t.date) >= thisMonthStart);
  const monthExpenses = monthTx.filter((t) => t.amount < 0);
  const totalSpent = Math.abs(monthExpenses.reduce((s, t) => s + t.amount, 0));

  // Days with spending this month
  const spendDays = new Set(monthExpenses.map((t) => t.date.split("T")[0]));
  const noSpendDays = currentDay - spendDays.size;

  // Category spending
  const catSpending = new Map<string, number>();
  for (const t of monthExpenses) {
    catSpending.set(t.category, (catSpending.get(t.category) || 0) + Math.abs(t.amount));
  }

  // Daily spending for streak calculation
  const dailySpend = new Map<string, number>();
  for (const t of monthExpenses) {
    const key = t.date.split("T")[0];
    dailySpend.set(key, (dailySpend.get(key) || 0) + Math.abs(t.amount));
  }

  // Last 7 days expenses
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);
  const last7Expenses = Math.abs(
    transactions
      .filter((t) => t.amount < 0 && new Date(t.date) >= weekAgo)
      .reduce((s, t) => s + t.amount, 0)
  );

  const challenges: Challenge[] = [];

  // ── Challenge 1: No-Spend Days ──
  const noSpendTarget = Math.max(5, Math.round(totalDays * 0.25));
  const noSpendPct = Math.min(100, Math.round((noSpendDays / noSpendTarget) * 100));
  challenges.push({
    id: "no-spend-days",
    title: "No-Spend Days",
    description: `Have ${noSpendTarget} days this month with zero spending`,
    icon: "ShieldCheck",
    difficulty: "easy",
    progress: noSpendPct,
    target: noSpendTarget,
    current: noSpendDays,
    unit: "days",
    status: noSpendDays >= noSpendTarget ? "completed" : currentDay >= totalDays ? "failed" : "active",
    tip: noSpendDays >= noSpendTarget
      ? "Incredible discipline! You've mastered the no-spend challenge."
      : "Try meal prepping on weekends to avoid weekday food spending.",
  });

  // ── Challenge 2: Budget Under Control ──
  // Spend less than the monthly average (pro-rated for days elapsed)
  const proratedBudget = (avgMonthlyExpenses * currentDay) / totalDays;
  const budgetPct = proratedBudget > 0
    ? Math.min(100, Math.round(((proratedBudget - totalSpent) / proratedBudget) * 100 + 50))
    : 50;
  const underBudget = totalSpent <= proratedBudget;
  challenges.push({
    id: "budget-control",
    title: "Budget Under Control",
    description: `Stay under your average monthly spend (${currencySymbol}${Math.round(avgMonthlyExpenses).toLocaleString()})`,
    icon: "Gauge",
    difficulty: "medium",
    progress: Math.max(0, Math.min(100, budgetPct)),
    target: Math.round(proratedBudget),
    current: Math.round(totalSpent),
    unit: currencySymbol,
    status: currentDay >= totalDays
      ? underBudget ? "completed" : "failed"
      : "active",
    tip: underBudget
      ? "You're spending below your average — great pace!"
      : "Consider postponing non-essential purchases to the next month.",
  });

  // ── Challenge 3: Savings Streak ──
  // Save at least 20% of income
  const savingsTarget = 20;
  const savingsPct = Math.min(100, Math.round((savingsRate / savingsTarget) * 100));
  challenges.push({
    id: "savings-streak",
    title: "20% Savings Rate",
    description: "Maintain a 20% or higher savings rate this month",
    icon: "PiggyBank",
    difficulty: "medium",
    progress: savingsPct,
    target: savingsTarget,
    current: Math.round(savingsRate * 10) / 10,
    unit: "%",
    status: savingsRate >= savingsTarget ? "completed" : currentDay >= totalDays ? "failed" : "active",
    tip: savingsRate >= savingsTarget
      ? "Your savings rate is stellar — you're building wealth!"
      : "Automate transfers to savings right after payday.",
  });

  // ── Challenge 4: Low-Spend Week ──
  const weeklyTarget = Math.round(avgMonthlyExpenses / 4);
  const weeklyPct = weeklyTarget > 0
    ? Math.min(100, Math.round(((weeklyTarget - last7Expenses) / weeklyTarget) * 100 + 50))
    : 50;
  challenges.push({
    id: "low-spend-week",
    title: "Low-Spend Week",
    description: `Keep this week's spending under ${currencySymbol}${weeklyTarget.toLocaleString()}`,
    icon: "Wallet",
    difficulty: "easy",
    progress: Math.max(0, Math.min(100, weeklyPct)),
    target: weeklyTarget,
    current: Math.round(last7Expenses),
    unit: currencySymbol,
    status: last7Expenses <= weeklyTarget ? "completed" : "active",
    tip: last7Expenses <= weeklyTarget
      ? "Great week! You kept spending in check."
      : "Review recurring subscriptions — small cuts add up fast.",
  });

  // ── Challenge 5: Health Score Push ──
  const scoreTarget = Math.min(100, healthScore < 60 ? 60 : healthScore < 80 ? 80 : 100);
  const scorePct = Math.min(100, Math.round((healthScore / scoreTarget) * 100));
  challenges.push({
    id: "health-score-push",
    title: `Reach ${scoreTarget} Health Score`,
    description: healthScore < 60
      ? "Boost your financial health score to 60+"
      : healthScore < 80
      ? "Push your score into the 'good' zone (80+)"
      : "Achieve a perfect 100 financial health score",
    icon: "HeartPulse",
    difficulty: healthScore < 60 ? "easy" : healthScore < 80 ? "medium" : "hard",
    progress: scorePct,
    target: scoreTarget,
    current: healthScore,
    unit: "pts",
    status: healthScore >= scoreTarget ? "completed" : "active",
    tip: healthScore >= scoreTarget
      ? "Outstanding! Your financial health is top-tier."
      : "Focus on building an emergency fund and reducing debt.",
  });

  // ── Challenge 6: Category Cap ──
  // Find top spending category and challenge the user to reduce it by 10%
  const topCat = Array.from(catSpending.entries()).sort((a, b) => b[1] - a[1])[0];
  if (topCat) {
    const [catName, catAmount] = topCat;
    const catTarget = Math.round(catAmount * 0.9); // 10% reduction target
    const catPctDone = catAmount <= catTarget
      ? 100
      : Math.max(0, Math.round(((catTarget * 2 - catAmount) / catTarget) * 100));
    challenges.push({
      id: "category-cap",
      title: `Cut ${catName}`,
      description: `Reduce ${catName} spending to under ${currencySymbol}${catTarget.toLocaleString()} this month`,
      icon: "Scissors",
      difficulty: "hard",
      progress: Math.max(0, Math.min(100, catPctDone)),
      target: catTarget,
      current: Math.round(catAmount),
      unit: currencySymbol,
      status: currentDay >= totalDays
        ? catAmount <= catTarget ? "completed" : "failed"
        : "active",
      tip: catAmount <= catTarget
        ? `Nice! You cut your ${catName} spending.`
        : `Look for free alternatives or batch purchases for ${catName}.`,
    });
  }

  return challenges;
}
