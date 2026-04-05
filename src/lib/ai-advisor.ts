/**
 * AI Financial Advisor — calls the server-side /api/ai-chat route
 * which proxies to OpenAI. The API key stays on the server (.env.local).
 */

export interface AiChatMessage {
  role: "user" | "assistant";
  text: string;
}

export async function askAi(
  question: string,
  financialSnapshot: string,
  history: AiChatMessage[],
): Promise<{ answer: string; error?: string }> {
  try {
    const res = await fetch("/api/ai-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, financialSnapshot, history }),
    });

    const data = await res.json();

    if (!res.ok) {
      console.error("[CashCurve AI]", res.status, data);
      return { answer: "", error: data.error ?? `AI error (${res.status})` };
    }

    return { answer: data.answer ?? "" };
  } catch (e) {
    console.error("[CashCurve AI] Network error:", e);
    return { answer: "", error: "Could not reach the AI service. Check your connection." };
  }
}

/**
 * Build a comprehensive text snapshot of ALL user financial data
 * to include in the system prompt.
 */
export function buildFinancialSnapshot(data: {
  currencySymbol: string;
  accounts: { name: string; type: string; balance: number }[];
  recentTransactions: { date: string; description: string; category: string; amount: number; accountName: string }[];
  goals: { name: string; targetAmount: number; currentAmount: number; monthlyContribution: number }[];
  loans: { name: string; outstandingBalance: number; emiAmount: number }[];
  investments: { name: string; assetClass: string; units: number; buyPrice: number; currentPrice: number }[];
  recurringBills: { name: string; amount: number; dayOfMonth: number; category: string }[];
  budgets: { category: string; limit: number }[];
  categoryBreakdown: { name: string; value: number; pct: number }[];
  monthlySnapshots: { label: string; income: number; expenses: number }[];
  // Key metrics
  spendableBalance: number;
  liquidBalance: number;
  totalNetWorth: number;
  avgMonthlyExpenses: number;
  avgMonthlyIncome: number;
  currentMonthExpenses: number;
  currentMonthIncome: number;
  currentMonthNet: number;
  lastMonthExpenses: number;
  lastMonthIncome: number;
  savingsRate: number;
  runwayMonths: number;
  financialScore: number;
  dailyAvgSpend: number;
  recurringTotal: number;
  recurringCount: number;
  upcomingBills7Days: number;
  forecast: {
    daysUntilRisk: number;
    lowestBalance: number;
    lowestDateLabel: string;
    endOfMonthBalance: number;
    bufferStatus: string;
    safeUntilLabel: string;
  };
}): string {
  const s = data.currencySymbol;
  const fmt = (n: number) => `${s}${Math.abs(Math.round(n)).toLocaleString("en-IN")}`;

  const lines: string[] = [];

  // Key metrics
  lines.push("═══ KEY METRICS ═══");
  lines.push(`Currency: ${s}`);
  lines.push(`Spendable balance (salary/checking): ${fmt(data.spendableBalance)}`);
  lines.push(`Liquid balance (all spendable accounts): ${fmt(data.liquidBalance)}`);
  lines.push(`Total net worth: ${fmt(data.totalNetWorth)}`);
  lines.push(`Financial score: ${data.financialScore}/100`);
  lines.push(`Savings rate: ${Math.round(data.savingsRate)}%`);
  lines.push(`Runway: ${data.runwayMonths.toFixed(1)} months at current spending`);
  lines.push(`Daily average spend: ${fmt(data.dailyAvgSpend)}/day`);
  lines.push("");

  // Monthly flow
  lines.push("═══ MONTHLY FLOW ═══");
  lines.push(`Average monthly income: ${fmt(data.avgMonthlyIncome)}`);
  lines.push(`Average monthly expenses: ${fmt(data.avgMonthlyExpenses)}`);
  lines.push(`Monthly surplus: ${fmt(data.avgMonthlyIncome - data.avgMonthlyExpenses)}`);
  lines.push(`This month income so far: ${fmt(data.currentMonthIncome)}`);
  lines.push(`This month expenses so far: ${fmt(data.currentMonthExpenses)}`);
  lines.push(`This month net: ${fmt(data.currentMonthNet)}`);
  lines.push(`Last month income: ${fmt(data.lastMonthIncome)}`);
  lines.push(`Last month expenses: ${fmt(data.lastMonthExpenses)}`);
  lines.push("");

  // Forecast
  lines.push("═══ 30-DAY FORECAST ═══");
  lines.push(`Buffer status: ${data.forecast.bufferStatus}`);
  lines.push(`Days until risk: ${data.forecast.daysUntilRisk}`);
  lines.push(`Safe until: ${data.forecast.safeUntilLabel}`);
  lines.push(`Lowest balance: ${fmt(data.forecast.lowestBalance)} on ${data.forecast.lowestDateLabel}`);
  lines.push(`End of month balance: ${fmt(data.forecast.endOfMonthBalance)}`);
  lines.push(`Safety buffer (25% of monthly expenses): ${fmt(data.avgMonthlyExpenses * 0.25)}`);
  lines.push("");

  // Accounts
  if (data.accounts.length > 0) {
    lines.push("═══ ACCOUNTS ═══");
    data.accounts.forEach((a) => {
      lines.push(`• ${a.name} (${a.type}): ${fmt(a.balance)}`);
    });
    lines.push("");
  }

  // Category breakdown
  if (data.categoryBreakdown.length > 0) {
    lines.push("═══ SPENDING BY CATEGORY (THIS MONTH) ═══");
    data.categoryBreakdown.forEach((c) => {
      lines.push(`• ${c.name}: ${fmt(c.value)} (${Math.round(c.pct)}%)`);
    });
    lines.push("");
  }

  // Recurring bills
  lines.push("═══ RECURRING BILLS ═══");
  lines.push(`Total: ${fmt(data.recurringTotal)}/month across ${data.recurringCount} bills`);
  lines.push(`Bills due in next 7 days: ${data.upcomingBills7Days}`);
  if (data.recurringBills.length > 0) {
    data.recurringBills.forEach((b) => {
      lines.push(`• ${b.name}: ${fmt(b.amount)} (day ${b.dayOfMonth}) — ${b.category}`);
    });
  }
  lines.push("");

  // Goals
  if (data.goals.length > 0) {
    lines.push("═══ SAVINGS GOALS ═══");
    data.goals.forEach((g) => {
      const pct = g.targetAmount > 0 ? Math.round((g.currentAmount / g.targetAmount) * 100) : 0;
      lines.push(`• ${g.name}: ${fmt(g.currentAmount)} / ${fmt(g.targetAmount)} (${pct}%) — contributing ${fmt(g.monthlyContribution)}/month`);
    });
    lines.push("");
  }

  // Loans
  if (data.loans.length > 0) {
    lines.push("═══ LOANS ═══");
    const totalEMI = data.loans.reduce((sum, l) => sum + l.emiAmount, 0);
    const totalOutstanding = data.loans.reduce((sum, l) => sum + l.outstandingBalance, 0);
    data.loans.forEach((l) => {
      lines.push(`• ${l.name}: ${fmt(l.outstandingBalance)} outstanding, EMI ${fmt(l.emiAmount)}/month`);
    });
    lines.push(`Total outstanding: ${fmt(totalOutstanding)}, Total EMIs: ${fmt(totalEMI)}/month`);
    lines.push("");
  }

  // Investments
  if (data.investments.length > 0) {
    lines.push("═══ INVESTMENTS ═══");
    data.investments.forEach((inv) => {
      const currentValue = inv.units * inv.currentPrice;
      const investedAmount = inv.units * inv.buyPrice;
      const gain = currentValue - investedAmount;
      lines.push(`• ${inv.name} (${inv.assetClass}): ${inv.units} units @ ${fmt(inv.currentPrice)}, Value ${fmt(currentValue)}, Cost ${fmt(investedAmount)}, ${gain >= 0 ? "Gain" : "Loss"} ${fmt(gain)}`);
    });
    lines.push("");
  }

  // Budgets
  if (data.budgets.length > 0) {
    lines.push("═══ BUDGETS ═══");
    data.budgets.forEach((b) => {
      lines.push(`• ${b.category}: ${fmt(b.limit)}/month limit`);
    });
    lines.push("");
  }

  // Monthly history
  if (data.monthlySnapshots.length > 0) {
    lines.push("═══ MONTHLY HISTORY (last 3 months) ═══");
    data.monthlySnapshots.slice(-3).forEach((m) => {
      lines.push(`• ${m.label}: In ${fmt(m.income)}, Out ${fmt(m.expenses)}, Net ${fmt(m.income - m.expenses)}`);
    });
    lines.push("");
  }

  // Recent transactions
  if (data.recentTransactions.length > 0) {
    lines.push("═══ RECENT TRANSACTIONS (last 15) ═══");
    data.recentTransactions.slice(0, 15).forEach((t) => {
      lines.push(`• ${t.date} | ${t.description} | ${t.category} | ${t.amount >= 0 ? "+" : "-"}${fmt(t.amount)} | ${t.accountName}`);
    });
    lines.push("");
  }

  lines.push(`Today's date: ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`);

  return lines.join("\n");
}
