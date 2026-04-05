/**
 * Financial Advisor — rule-based natural language query engine.
 * Takes a user question + full financial context and returns a rich answer.
 * No LLM needed — pattern matching + arithmetic on real data.
 */

export interface FinancialContext {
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
  forecast: {
    daysUntilRisk: number;
    lowestBalance: number;
    lowestDateLabel: string;
    endOfMonthBalance: number;
    bufferStatus: "healthy" | "tight" | "risky";
    safeUntilLabel: string;
  };
  recurringTotal: number;
  recurringCount: number;
  upcomingBills7Days: number;
  dailyAvgSpend: number;
  currencySymbol: string;
  categoryBreakdown: { name: string; value: number; pct: number }[];
  goals: { name: string; targetAmount: number; currentAmount: number; monthlyContribution: number }[];
  loans: { name: string; outstandingBalance: number; emiAmount: number }[];
}

export interface AdvisorResponse {
  answer: string;
  verdict: "yes" | "no" | "maybe" | "info";
  tip?: string;
}

// ── Amount extraction ──

function extractAmount(text: string): number | null {
  const lakhMatch = text.match(/([\d.]+)\s*lakhs?/i);
  if (lakhMatch) return Math.round(parseFloat(lakhMatch[1]) * 100000);

  const croreMatch = text.match(/([\d.]+)\s*crores?/i);
  if (croreMatch) return Math.round(parseFloat(croreMatch[1]) * 10000000);

  const kMatch = text.match(/([\d.]+)\s*k\b/i);
  if (kMatch) return Math.round(parseFloat(kMatch[1]) * 1000);

  const numMatch = text.match(/(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)/i);
  if (numMatch) {
    const cleaned = numMatch[1].replace(/,/g, "");
    const val = parseFloat(cleaned);
    if (!isNaN(val) && val > 0) return Math.round(val);
  }
  return null;
}

// ── Item extraction (what the user wants to buy) ──

function extractItem(text: string): string {
  // "can i buy a new watch for 5000" → "a new watch"
  const buyMatch = text.match(/(?:buy|get|purchase|afford)\s+(.+?)(?:\s+(?:for|at|costing|worth|of|priced)\s+|$|\?)/i);
  if (buyMatch) {
    const item = buyMatch[1].replace(/\s+$/, "").replace(/\?$/, "");
    if (item && item.length < 50) return item;
  }
  return "";
}

// ── Intent detection ──

type Intent =
  | "can_afford_now"       // "can I buy X this month?"
  | "when_can_afford"      // "when can I afford X?"
  | "how_much_need"        // "how much more do I need for X?"
  | "how_much_can_spend"   // "how much can I spend?"
  | "emi_check"            // "can I afford an EMI of X?"
  | "financial_health"     // "how am I doing?"
  | "savings_question"     // "how much am I saving?"
  | "runway_question"      // "how long will my money last?"
  | "expense_question"     // "how much am I spending?"
  | "top_expense"          // "where does my money go?"
  | "balance_question"     // "what's my balance?"
  | "goal_question"        // "how are my goals?"
  | "loan_question"        // "what about my loans?"
  | "bill_question"        // "what bills are coming up?"
  | "month_end_question"   // "will I be okay by month end?"
  | "compare_month"        // "am I spending more this month?"
  | "net_worth_question"   // "what's my net worth?"
  | "unknown";

function detectIntent(q: string): Intent {
  const lower = q.toLowerCase();

  // Expense report — "how much am I spending"
  if (
    lower.includes("how much am i spending") ||
    lower.includes("what are my expenses") || lower.includes("my spending") ||
    (lower.includes("total expense") && !lower.includes("can") && !lower.includes("should"))
  ) {
    return "expense_question";
  }

  // Top expense / where money goes
  if (
    lower.includes("where") && (lower.includes("money go") || lower.includes("spend")) ||
    lower.includes("top expense") || lower.includes("biggest expense") ||
    lower.includes("most money") || lower.includes("top spending") ||
    lower.includes("category") || lower.includes("breakdown")
  ) {
    return "top_expense";
  }

  // Compare month
  if (
    (lower.includes("more") || lower.includes("less") || lower.includes("compared") || lower.includes("versus") || lower.includes("vs")) &&
    (lower.includes("last month") || lower.includes("previous month"))
  ) {
    return "compare_month";
  }

  // How much can I spend (budget question)
  if (
    (lower.includes("how much") || lower.includes("what can")) &&
    (lower.includes("spend") || lower.includes("spare") || lower.includes("budget") || lower.includes("free to"))
  ) {
    return "how_much_can_spend";
  }

  // How much more do I need
  if (
    (lower.includes("how much more") || lower.includes("how much do i need") || lower.includes("what more") || lower.includes("how much i need")) &&
    (lower.includes("buy") || lower.includes("afford") || lower.includes("need") || lower.includes("save") || lower.includes("purchase") || lower.includes("get"))
  ) {
    return "how_much_need";
  }

  // EMI check
  if (lower.includes("emi") || lower.includes("installment") || lower.includes("monthly payment")) {
    return "emi_check";
  }

  // Affordability now
  if (
    (lower.includes("can i") || lower.includes("should i") || lower.includes("is it ok") || lower.includes("is it safe") || lower.includes("is it wise") || lower.includes("able to")) &&
    (lower.includes("buy") || lower.includes("spend") || lower.includes("afford") || lower.includes("get a") || lower.includes("get an") || lower.includes("purchase") || lower.includes("invest") || lower.includes("take") || lower.includes("go for"))
  ) {
    if (lower.includes("when") || lower.includes("how long") || lower.includes("by when")) {
      return "when_can_afford";
    }
    return "can_afford_now";
  }

  // When can I afford
  if (
    (lower.includes("when") || lower.includes("how long") || lower.includes("how many months") || lower.includes("by when") || lower.includes("how soon")) &&
    (lower.includes("afford") || lower.includes("buy") || lower.includes("save") || lower.includes("purchase") || lower.includes("get"))
  ) {
    return "when_can_afford";
  }

  // Goal question
  if (lower.includes("goal") || lower.includes("target") || lower.includes("saving for")) {
    return "goal_question";
  }

  // Loan question
  if (lower.includes("loan") || lower.includes("debt") || lower.includes("owe") || lower.includes("mortgage")) {
    return "loan_question";
  }

  // Bill question
  if (lower.includes("bill") || lower.includes("upcoming") || lower.includes("due") || lower.includes("recurring")) {
    return "bill_question";
  }

  // Month end
  if (
    lower.includes("month end") || lower.includes("end of month") || lower.includes("month-end") ||
    (lower.includes("okay") && lower.includes("month")) || (lower.includes("survive") && lower.includes("month")) ||
    lower.includes("make it through") || lower.includes("get through this month")
  ) {
    return "month_end_question";
  }

  // Net worth
  if (lower.includes("net worth") || lower.includes("networth") || lower.includes("total worth") || lower.includes("total assets")) {
    return "net_worth_question";
  }

  // Financial health
  if (
    lower.includes("how am i doing") || lower.includes("financial health") ||
    lower.includes("am i okay") || lower.includes("am i fine") || lower.includes("am i good") ||
    lower.includes("financial score") || lower.includes("how's my finance") ||
    lower.includes("my financial") || lower.includes("overall") || lower.includes("summary") ||
    lower.includes("report") || lower.includes("snapshot")
  ) {
    return "financial_health";
  }

  // Savings
  if (lower.includes("saving") || lower.includes("savings rate") || lower.includes("am i saving")) {
    return "savings_question";
  }

  // Runway
  if (
    (lower.includes("how long") && (lower.includes("last") || lower.includes("survive"))) ||
    lower.includes("runway") ||
    (lower.includes("run out") && lower.includes("money"))
  ) {
    return "runway_question";
  }

  // Balance
  if (lower.includes("balance") || lower.includes("how much do i have") || lower.includes("what do i have") || lower.includes("what's in my account")) {
    return "balance_question";
  }

  // Fuzzy: any mention of buy/afford with an amount → try affordability
  if ((lower.includes("buy") || lower.includes("afford") || lower.includes("purchase") || lower.includes("get")) && extractAmount(q) !== null) {
    return "can_afford_now";
  }

  return "unknown";
}

// ── Formatting helpers ──

function fmt(amount: number, sym: string): string {
  return `${sym}${Math.abs(Math.round(amount)).toLocaleString("en-IN")}`;
}

function pct(n: number): string {
  return `${Math.round(n)}%`;
}

function monthsToWords(m: number): string {
  if (m < 1) return "less than a month";
  if (m === 1) return "about 1 month";
  const years = Math.floor(m / 12);
  const remaining = Math.round(m % 12);
  if (years === 0) return `about ${remaining} month${remaining !== 1 ? "s" : ""}`;
  if (remaining === 0) return `about ${years} year${years !== 1 ? "s" : ""}`;
  return `about ${years} year${years !== 1 ? "s" : ""} and ${remaining} month${remaining !== 1 ? "s" : ""}`;
}

function futureDate(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

function daysLeftInMonth(): number {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return end.getDate() - now.getDate();
}

// ── Main advisor function ──

export function askAdvisor(question: string, ctx: FinancialContext): AdvisorResponse {
  const intent = detectIntent(question);
  const amount = extractAmount(question);
  const item = extractItem(question);
  const s = ctx.currencySymbol;
  const monthlySurplus = ctx.avgMonthlyIncome - ctx.avgMonthlyExpenses;
  const buffer = ctx.avgMonthlyExpenses * 0.25;
  const daysLeft = daysLeftInMonth();
  const totalLoansEMI = ctx.loans.reduce((sum, l) => sum + l.emiAmount, 0);
  const totalLoansOutstanding = ctx.loans.reduce((sum, l) => sum + l.outstandingBalance, 0);

  switch (intent) {
    // ─── CAN I AFFORD X NOW? ───
    case "can_afford_now": {
      if (!amount) {
        return {
          answer: `I need a price to check! Try something like "Can I buy ${item || "a watch"} for ${s}5,000?"`,
          verdict: "info",
        };
      }

      const afterPurchase = ctx.spendableBalance - amount;
      const forecastAfter = ctx.forecast.lowestBalance - amount;
      const ratioToIncome = amount / (ctx.avgMonthlyIncome || 1);
      const ratioToBalance = amount / (ctx.spendableBalance || 1);
      const itemLabel = item ? ` on ${item}` : "";

      // Easy yes
      if (afterPurchase > buffer * 2 && forecastAfter > buffer) {
        const lines = [`**Yes, you can comfortably spend ${fmt(amount, s)}${itemLabel}.**`];
        lines.push("");
        lines.push(`• Your balance after: ${fmt(afterPurchase, s)}`);
        lines.push(`• Safety buffer: ${fmt(buffer, s)}`);
        lines.push(`• Forecast low point after: ${fmt(Math.max(forecastAfter, 0), s)} on ${ctx.forecast.lowestDateLabel}`);
        if (ratioToIncome > 0.3) {
          lines.push(`• That's ${pct(ratioToIncome * 100)} of your monthly income — significant, but affordable.`);
        }
        return {
          answer: lines.join("\n"),
          verdict: "yes",
          tip: ctx.forecast.bufferStatus === "healthy"
            ? "Your finances are in great shape — enjoy it!"
            : undefined,
        };
      }

      // Hard no
      if (afterPurchase < buffer || forecastAfter < 0) {
        const shortfall = amount - Math.max(ctx.spendableBalance - buffer, 0);
        const monthsToSave = monthlySurplus > 0 ? Math.ceil(shortfall / monthlySurplus) : null;

        const lines = [`**Not right now.** Spending ${fmt(amount, s)}${itemLabel} would push you below safety.`];
        lines.push("");
        lines.push(`• Your current balance: ${fmt(ctx.spendableBalance, s)}`);
        lines.push(`• Balance after purchase: ${fmt(Math.max(afterPurchase, 0), s)}`);
        lines.push(`• Safety buffer: ${fmt(buffer, s)}`);
        if (ctx.forecast.bufferStatus === "risky") {
          lines.push(`• Your forecast is already at risk — balance dips to ${fmt(ctx.forecast.lowestBalance, s)} by ${ctx.forecast.lowestDateLabel}.`);
        }
        lines.push("");
        if (monthsToSave && monthsToSave <= 24) {
          lines.push(`**How to get there:** Save ${fmt(monthlySurplus, s)}/month and you'll have enough in ${monthsToWords(monthsToSave)} (by **${futureDate(monthsToSave)}**).`);
        } else if (monthlySurplus <= 0) {
          lines.push(`You're currently spending more than you earn. Focus on reducing expenses first.`);
        } else {
          lines.push(`This would take over 2 years at your current savings rate. Consider if there's a more affordable option.`);
        }

        return {
          answer: lines.join("\n"),
          verdict: "no",
          tip: shortfall > 0 ? `You're short by ${fmt(shortfall, s)} beyond your safety buffer.` : undefined,
        };
      }

      // Maybe — tight but possible
      const lines = [`**It's possible, but tight.** Spending ${fmt(amount, s)}${itemLabel} won't break the bank, but it'll cut your buffer thin.`];
      lines.push("");
      lines.push(`• Balance after: ${fmt(afterPurchase, s)} (buffer: ${fmt(buffer, s)})`);
      lines.push(`• Forecast low after: ~${fmt(Math.max(forecastAfter, 0), s)} on ${ctx.forecast.lowestDateLabel}`);
      lines.push(`• That's ${pct(ratioToBalance * 100)} of your current balance.`);
      if (daysLeft > 7) {
        lines.push("");
        lines.push(`Maybe wait ${daysLeft > 14 ? "until after your next salary" : `${daysLeft} more days until month end`}?`);
      }

      return {
        answer: lines.join("\n"),
        verdict: "maybe",
        tip: "Use the What-If simulator to model the impact of this purchase on your 30-day forecast.",
      };
    }

    // ─── WHEN CAN I AFFORD X? ───
    case "when_can_afford": {
      if (!amount) {
        return {
          answer: `I need a price! e.g. "When can I buy ${item || "a car"} for ${s}1,50,000?"`,
          verdict: "info",
        };
      }

      const itemLabel = item ? ` for ${item}` : "";
      const safeBalance = Math.max(ctx.spendableBalance - buffer * 2, 0);

      // Already affordable
      if (safeBalance >= amount) {
        return {
          answer: `**Right now!** You already have ${fmt(ctx.spendableBalance, s)} and spending ${fmt(amount, s)}${itemLabel} keeps you at ${fmt(ctx.spendableBalance - amount, s)} — well above your ${fmt(buffer, s)} safety buffer.\n\nGo for it if you've thought it through!`,
          verdict: "yes",
        };
      }

      if (monthlySurplus <= 0) {
        return {
          answer: `**Tough situation.** Your monthly expenses (${fmt(ctx.avgMonthlyExpenses, s)}) exceed your income (${fmt(ctx.avgMonthlyIncome, s)}), so there's no surplus to save from.\n\nTo save ${fmt(amount, s)}${itemLabel}, you'd first need to create a monthly surplus by cutting expenses or increasing income.`,
          verdict: "no",
          tip: "Go to 'Where Money Goes' to spot categories where you can cut back.",
        };
      }

      const needed = amount - safeBalance;
      const months = Math.ceil(needed / monthlySurplus);

      const lines = [`**You need ${fmt(needed, s)} more${itemLabel}.**`];
      lines.push("");
      lines.push(`• Already available for this: ${fmt(safeBalance, s)}`);
      lines.push(`• Your monthly surplus: ${fmt(monthlySurplus, s)}`);
      lines.push(`• Time to save up: **${monthsToWords(months)}** → by **${futureDate(months)}**`);
      if (months > 6) {
        lines.push("");
        lines.push(`That's a long wait. You could speed it up by:`);
        lines.push(`  1. Cutting discretionary spending (you spend ${fmt(ctx.dailyAvgSpend, s)}/day on average)`);
        lines.push(`  2. Setting up a dedicated Goal to track progress`);
        if (ctx.categoryBreakdown.length > 0) {
          const top = ctx.categoryBreakdown[0];
          lines.push(`  3. Your biggest expense is ${top.name} (${fmt(top.value, s)}/month) — any room to reduce?`);
        }
      }

      return {
        answer: lines.join("\n"),
        verdict: months <= 2 ? "yes" : months <= 6 ? "maybe" : "no",
        tip: months >= 2 ? "Create a Goal to track your savings progress automatically." : undefined,
      };
    }

    // ─── HOW MUCH MORE DO I NEED? ───
    case "how_much_need": {
      if (!amount) {
        return {
          answer: `Tell me the price! e.g. "How much more do I need to buy ${item || "a car"} for ${s}1,50,000?"`,
          verdict: "info",
        };
      }

      const itemLabel = item ? ` for ${item}` : "";
      const safeBalance = Math.max(ctx.spendableBalance - buffer * 2, 0);

      if (safeBalance >= amount) {
        return {
          answer: `**You already have enough!** Your spendable balance is ${fmt(ctx.spendableBalance, s)}, and after keeping ${fmt(buffer * 2, s)} as a safety buffer, you have ${fmt(safeBalance, s)} available — more than the ${fmt(amount, s)} you need${itemLabel}.`,
          verdict: "yes",
        };
      }

      const shortfall = amount - safeBalance;
      const months = monthlySurplus > 0 ? Math.ceil(shortfall / monthlySurplus) : null;

      const lines = [`**You need ${fmt(shortfall, s)} more${itemLabel}.**`];
      lines.push("");
      lines.push(`• Price: ${fmt(amount, s)}`);
      lines.push(`• Available (after safety buffer): ${fmt(safeBalance, s)}`);
      lines.push(`• Shortfall: ${fmt(shortfall, s)}`);
      if (months) {
        lines.push(`• At your ${fmt(monthlySurplus, s)}/month surplus: **${monthsToWords(months)}** → by **${futureDate(months)}**`);
      } else {
        lines.push(`• You're spending more than you earn, so saving isn't possible yet.`);
      }

      return {
        answer: lines.join("\n"),
        verdict: months && months <= 3 ? "maybe" : "no",
        tip: months && months > 3 ? "Create a Goal in the app to track your progress towards this purchase." : undefined,
      };
    }

    // ─── HOW MUCH CAN I SPEND? ───
    case "how_much_can_spend": {
      const safeAmount = Math.max(ctx.spendableBalance - buffer * 2, 0);
      const forecastSafe = Math.max(ctx.forecast.lowestBalance - buffer, 0);
      const conservativeAmount = Math.min(safeAmount, forecastSafe);

      if (conservativeAmount <= 0) {
        return {
          answer: `**Your budget is very tight right now.**\n\n• Balance: ${fmt(ctx.spendableBalance, s)}\n• Safety buffer: ${fmt(buffer, s)}\n• Forecast low: ${fmt(ctx.forecast.lowestBalance, s)} by ${ctx.forecast.lowestDateLabel}\n\nBest to hold off on discretionary spending until after your next pay.`,
          verdict: "no",
          tip: `You have ${daysLeft} days left in this month. Your recurring bills total ${fmt(ctx.recurringTotal, s)}/month.`,
        };
      }

      const lines = [`**You can safely spend up to ${fmt(conservativeAmount, s)} this month** without endangering your safety buffer.`];
      lines.push("");
      lines.push(`• Current balance: ${fmt(ctx.spendableBalance, s)}`);
      lines.push(`• Safety buffer (kept aside): ${fmt(buffer * 2, s)}`);
      lines.push(`• Your forecast's lowest point: ${fmt(ctx.forecast.lowestBalance, s)} on ${ctx.forecast.lowestDateLabel}`);
      lines.push(`• Days left in month: ${daysLeft}`);
      if (ctx.recurringTotal > 0) {
        lines.push(`• Upcoming recurring bills: ${fmt(ctx.recurringTotal, s)}/month (${ctx.recurringCount} bills)`);
      }

      return {
        answer: lines.join("\n"),
        verdict: conservativeAmount > ctx.avgMonthlyExpenses * 0.1 ? "yes" : "maybe",
        tip: "This amount factors in your upcoming bills and daily spending patterns from your forecast.",
      };
    }

    // ─── EMI CHECK ───
    case "emi_check": {
      const emiAmount = amount ?? 0;
      if (!emiAmount) {
        return {
          answer: `Tell me the EMI amount! e.g. "Can I afford an EMI of ${s}5,000?"`,
          verdict: "info",
        };
      }

      const currentEMIs = totalLoansEMI;
      const totalEMIAfter = currentEMIs + emiAmount;
      const emiToIncomeRatio = totalEMIAfter / (ctx.avgMonthlyIncome || 1);
      const surplusAfterEMI = monthlySurplus - emiAmount;

      const lines: string[] = [];
      if (emiToIncomeRatio < 0.3 && surplusAfterEMI > buffer) {
        lines.push(`**Yes, you can handle a ${fmt(emiAmount, s)}/month EMI.**`);
        lines.push("");
        lines.push(`• Your monthly income: ${fmt(ctx.avgMonthlyIncome, s)}`);
        lines.push(`• Current EMIs: ${fmt(currentEMIs, s)}`);
        lines.push(`• New total EMIs: ${fmt(totalEMIAfter, s)} (${pct(emiToIncomeRatio * 100)} of income)`);
        lines.push(`• Surplus after new EMI: ${fmt(surplusAfterEMI, s)}/month`);
        return { answer: lines.join("\n"), verdict: "yes", tip: "Financial experts recommend keeping total EMIs under 30% of income." };
      } else if (emiToIncomeRatio < 0.5 && surplusAfterEMI > 0) {
        lines.push(`**It's possible but will stretch your budget.** A ${fmt(emiAmount, s)}/month EMI puts your total EMIs at ${pct(emiToIncomeRatio * 100)} of income.`);
        lines.push("");
        lines.push(`• Monthly income: ${fmt(ctx.avgMonthlyIncome, s)}`);
        lines.push(`• Total EMIs after: ${fmt(totalEMIAfter, s)}`);
        lines.push(`• Remaining surplus: ${fmt(surplusAfterEMI, s)}/month`);
        return { answer: lines.join("\n"), verdict: "maybe", tip: "This leaves little room for emergencies. Consider a smaller loan or longer tenure." };
      } else {
        lines.push(`**This EMI would be too heavy.** ${fmt(emiAmount, s)}/month pushes your total EMIs to ${pct(emiToIncomeRatio * 100)} of income.`);
        lines.push("");
        lines.push(`• Monthly income: ${fmt(ctx.avgMonthlyIncome, s)}`);
        lines.push(`• Current EMIs: ${fmt(currentEMIs, s)}`);
        lines.push(`• After new EMI: ${fmt(totalEMIAfter, s)} — surplus drops to ${fmt(Math.max(surplusAfterEMI, 0), s)}`);
        return { answer: lines.join("\n"), verdict: "no", tip: "Try reducing the loan amount or increasing tenure to lower the EMI." };
      }
    }

    // ─── FINANCIAL HEALTH ───
    case "financial_health": {
      const status = ctx.forecast.bufferStatus;
      const scoreEmoji = ctx.financialScore >= 70 ? "💚" : ctx.financialScore >= 40 ? "🟡" : "🔴";

      const lines: string[] = [];
      if (status === "healthy") {
        lines.push(`${scoreEmoji} **You're doing great!** Your finances look solid.`);
      } else if (status === "tight") {
        lines.push(`${scoreEmoji} **You're okay, but watch your spending.** Things are a bit tight.`);
      } else {
        lines.push(`${scoreEmoji} **Things are tight — let's look at what's happening.**`);
      }

      lines.push("");
      lines.push(`**💰 Money**`);
      lines.push(`• Salary account: ${fmt(ctx.spendableBalance, s)}`);
      lines.push(`• Liquid balance: ${fmt(ctx.liquidBalance, s)}`);
      lines.push(`• Net worth: ${fmt(ctx.totalNetWorth, s)}`);

      lines.push("");
      lines.push(`**📊 Monthly Flow**`);
      lines.push(`• Income: ${fmt(ctx.avgMonthlyIncome, s)}`);
      lines.push(`• Expenses: ${fmt(ctx.avgMonthlyExpenses, s)}`);
      lines.push(`• Surplus: ${monthlySurplus >= 0 ? "+" : "-"}${fmt(monthlySurplus, s)} (${pct(ctx.savingsRate)}% savings rate)`);
      if (totalLoansEMI > 0) {
        lines.push(`• Loan EMIs: ${fmt(totalLoansEMI, s)}/month`);
      }

      lines.push("");
      lines.push(`**🔮 Forecast**`);
      lines.push(`• ${ctx.forecast.daysUntilRisk > 14 ? "Safe for the next 30 days ✓" : `Risk in ${ctx.forecast.daysUntilRisk} days — balance may dip to ${fmt(ctx.forecast.lowestBalance, s)} by ${ctx.forecast.lowestDateLabel}`}`);
      lines.push(`• Runway: ${ctx.runwayMonths} months at current spending`);
      lines.push(`• Financial Score: **${ctx.financialScore}/100**`);

      return {
        answer: lines.join("\n"),
        verdict: status === "healthy" ? "yes" : status === "tight" ? "maybe" : "no",
        tip: status !== "healthy" ? "Check 'Where Money Goes' to identify cost-cutting opportunities." : undefined,
      };
    }

    // ─── SAVINGS ───
    case "savings_question": {
      const lines = [`You're saving about **${pct(ctx.savingsRate)}** of your income.`];
      lines.push("");
      lines.push(`• Monthly income: ${fmt(ctx.avgMonthlyIncome, s)}`);
      lines.push(`• Monthly expenses: ${fmt(ctx.avgMonthlyExpenses, s)}`);
      lines.push(`• Monthly surplus: ${monthlySurplus >= 0 ? "+" : ""}${fmt(monthlySurplus, s)}`);
      if (ctx.goals.length > 0) {
        const totalGoalContrib = ctx.goals.reduce((sum, g) => sum + g.monthlyContribution, 0);
        lines.push(`• Going to goals: ${fmt(totalGoalContrib, s)}/month across ${ctx.goals.length} goal${ctx.goals.length !== 1 ? "s" : ""}`);
      }
      if (ctx.savingsRate < 10) {
        lines.push("");
        lines.push(`⚠️ Your savings rate is below 10%. Aim for at least 20%.`);
      } else if (ctx.savingsRate >= 30) {
        lines.push("");
        lines.push(`🌟 Excellent! You're saving well above the recommended 20%.`);
      }

      return {
        answer: lines.join("\n"),
        verdict: ctx.savingsRate >= 20 ? "yes" : ctx.savingsRate >= 10 ? "maybe" : "no",
        tip: ctx.savingsRate < 20
          ? "Check 'Where Money Goes' to find categories where you can cut back."
          : "Consider investing your surplus for long-term growth.",
      };
    }

    // ─── RUNWAY ───
    case "runway_question": {
      const lines = [`At your current spending rate, your money would last **${monthsToWords(ctx.runwayMonths)}**.`];
      lines.push("");
      lines.push(`• Salary account: ${fmt(ctx.spendableBalance, s)}`);
      lines.push(`• Avg monthly expenses: ${fmt(ctx.avgMonthlyExpenses, s)}`);
      lines.push(`• Daily burn rate: ${fmt(ctx.dailyAvgSpend, s)}/day`);
      if (ctx.forecast.daysUntilRisk <= 14) {
        lines.push(`• ⚠️ Forecast shows risk in ${ctx.forecast.daysUntilRisk} days`);
      }

      return {
        answer: lines.join("\n"),
        verdict: ctx.runwayMonths >= 3 ? "yes" : ctx.runwayMonths >= 1 ? "maybe" : "no",
        tip: ctx.runwayMonths < 3
          ? "Financial experts recommend 3-6 months of expenses as an emergency fund."
          : ctx.runwayMonths >= 6
          ? "You have a healthy emergency buffer!"
          : undefined,
      };
    }

    // ─── EXPENSES ───
    case "expense_question": {
      const dayOfMonth = new Date().getDate();
      const projectedMonthly = dayOfMonth > 0 ? Math.round(ctx.currentMonthExpenses / dayOfMonth * 30) : ctx.currentMonthExpenses;
      const overUnder = projectedMonthly - ctx.avgMonthlyExpenses;

      const lines = [`**This month's spending so far: ${fmt(ctx.currentMonthExpenses, s)}**`];
      lines.push("");
      lines.push(`• Daily average: ${fmt(ctx.dailyAvgSpend, s)}/day`);
      lines.push(`• Recurring bills: ${fmt(ctx.recurringTotal, s)}/month (${ctx.recurringCount} bills)`);
      lines.push(`• Projected for full month: ~${fmt(projectedMonthly, s)}`);
      lines.push(`• Monthly average: ${fmt(ctx.avgMonthlyExpenses, s)}`);
      if (overUnder > 0) {
        lines.push(`• ⚠️ On track to spend ${fmt(overUnder, s)} **more** than your average`);
      } else {
        lines.push(`• ✓ On track to spend ${fmt(Math.abs(overUnder), s)} **less** than your average`);
      }

      if (ctx.categoryBreakdown.length > 0) {
        lines.push("");
        lines.push("**Top categories:**");
        ctx.categoryBreakdown.slice(0, 4).forEach((c) => {
          lines.push(`• ${c.name}: ${fmt(c.value, s)} (${pct(c.pct)})`);
        });
      }

      return {
        answer: lines.join("\n"),
        verdict: "info",
        tip: overUnder > 0
          ? `You're trending above average. Check 'Where Money Goes' for details.`
          : undefined,
      };
    }

    // ─── TOP EXPENSES ───
    case "top_expense": {
      if (ctx.categoryBreakdown.length === 0) {
        return { answer: "No expense data yet this month. Start logging transactions!", verdict: "info" };
      }

      const lines = [`**Here's where your money is going this month:**`];
      lines.push("");
      ctx.categoryBreakdown.slice(0, 6).forEach((c, i) => {
        const bar = "█".repeat(Math.max(1, Math.round(c.pct / 5)));
        lines.push(`${i + 1}. **${c.name}**: ${fmt(c.value, s)} (${pct(c.pct)}) ${bar}`);
      });
      lines.push("");
      lines.push(`Total spent this month: ${fmt(ctx.currentMonthExpenses, s)}`);

      return {
        answer: lines.join("\n"),
        verdict: "info",
        tip: "Look at your top category — even a 10% cut there can make a meaningful difference.",
      };
    }

    // ─── COMPARE TO LAST MONTH ───
    case "compare_month": {
      const expDiff = ctx.currentMonthExpenses - ctx.lastMonthExpenses;
      const incDiff = ctx.currentMonthIncome - ctx.lastMonthIncome;

      const lines = [`**This month vs last month:**`];
      lines.push("");
      lines.push(`• Income: ${fmt(ctx.currentMonthIncome, s)} vs ${fmt(ctx.lastMonthIncome, s)} (${incDiff >= 0 ? "+" : ""}${fmt(incDiff, s)})`);
      lines.push(`• Expenses: ${fmt(ctx.currentMonthExpenses, s)} vs ${fmt(ctx.lastMonthExpenses, s)} (${expDiff >= 0 ? "+" : ""}${fmt(expDiff, s)})`);
      lines.push(`• Net: ${fmt(ctx.currentMonthNet, s)} this month`);

      if (expDiff > 0) {
        lines.push("");
        lines.push(`⚠️ You're spending ${fmt(expDiff, s)} more than last month.`);
      } else {
        lines.push("");
        lines.push(`✓ You've spent ${fmt(Math.abs(expDiff), s)} less than last month so far. Keep it up!`);
      }

      return {
        answer: lines.join("\n"),
        verdict: expDiff <= 0 ? "yes" : "maybe",
      };
    }

    // ─── GOALS ───
    case "goal_question": {
      if (ctx.goals.length === 0) {
        return {
          answer: "You don't have any goals set up yet. Go to **Goals** to create one — it'll help you save with purpose!",
          verdict: "info",
        };
      }

      const lines = [`**Your savings goals:**`];
      lines.push("");
      ctx.goals.forEach((g) => {
        const progress = g.targetAmount > 0 ? Math.round((g.currentAmount / g.targetAmount) * 100) : 0;
        const remaining = Math.max(g.targetAmount - g.currentAmount, 0);
        const monthsLeft = g.monthlyContribution > 0 ? Math.ceil(remaining / g.monthlyContribution) : null;
        lines.push(`• **${g.name}**: ${fmt(g.currentAmount, s)} / ${fmt(g.targetAmount, s)} (${pct(progress)})`);
        if (monthsLeft) {
          lines.push(`  → ${monthsToWords(monthsLeft)} to go at ${fmt(g.monthlyContribution, s)}/month`);
        }
      });

      return {
        answer: lines.join("\n"),
        verdict: "info",
      };
    }

    // ─── LOANS ───
    case "loan_question": {
      if (ctx.loans.length === 0) {
        return { answer: "You have no loans recorded. That's great — you're debt-free! 🎉", verdict: "yes" };
      }

      const lines = [`**Your loans:**`];
      lines.push("");
      ctx.loans.forEach((l) => {
        lines.push(`• **${l.name}**: ${fmt(l.outstandingBalance, s)} remaining, EMI ${fmt(l.emiAmount, s)}/month`);
      });
      lines.push("");
      lines.push(`**Total outstanding:** ${fmt(totalLoansOutstanding, s)}`);
      lines.push(`**Total EMIs:** ${fmt(totalLoansEMI, s)}/month (${pct((totalLoansEMI / (ctx.avgMonthlyIncome || 1)) * 100)} of income)`);

      return {
        answer: lines.join("\n"),
        verdict: (totalLoansEMI / (ctx.avgMonthlyIncome || 1)) < 0.3 ? "info" : "maybe",
        tip: (totalLoansEMI / (ctx.avgMonthlyIncome || 1)) >= 0.3
          ? "Your EMI-to-income ratio is above 30%. Consider prepaying your highest-interest loan first."
          : undefined,
      };
    }

    // ─── BILLS ───
    case "bill_question": {
      const lines: string[] = [];
      if (ctx.recurringCount === 0) {
        return { answer: "No recurring bills set up. Add your bills in 'Income & Flow' so I can track them for you!", verdict: "info" };
      }

      lines.push(`**Your recurring bills:**`);
      lines.push("");
      lines.push(`• Total: ${fmt(ctx.recurringTotal, s)}/month across ${ctx.recurringCount} bill${ctx.recurringCount !== 1 ? "s" : ""}`);
      lines.push(`• Bills due in next 7 days: ${ctx.upcomingBills7Days}`);
      if (totalLoansEMI > 0) {
        lines.push(`• Loan EMIs (included above): ${fmt(totalLoansEMI, s)}/month`);
      }
      lines.push(`• Remaining after bills: ${fmt(Math.max(ctx.spendableBalance - ctx.recurringTotal, 0), s)}`);

      return {
        answer: lines.join("\n"),
        verdict: ctx.upcomingBills7Days > 0 ? "maybe" : "info",
        tip: ctx.upcomingBills7Days > 0 ? `${ctx.upcomingBills7Days} bill${ctx.upcomingBills7Days !== 1 ? "s" : ""} coming up this week — make sure you have enough balance.` : undefined,
      };
    }

    // ─── MONTH END QUESTION ───
    case "month_end_question": {
      const eom = ctx.forecast.endOfMonthBalance;
      const lines: string[] = [];

      if (eom > buffer && ctx.forecast.daysUntilRisk > 14) {
        lines.push(`**Yes, you'll be fine!** Your forecast shows ${fmt(eom, s)} by month end.`);
        lines.push("");
        lines.push(`• Current balance: ${fmt(ctx.spendableBalance, s)}`);
        lines.push(`• Estimated month-end: ${fmt(eom, s)}`);
        lines.push(`• Lowest point: ${fmt(ctx.forecast.lowestBalance, s)} on ${ctx.forecast.lowestDateLabel}`);
        lines.push(`• ${daysLeft} days left in this month`);
        return { answer: lines.join("\n"), verdict: "yes" };
      }

      if (eom > 0) {
        lines.push(`**You'll make it, but it's going to be tight.** Forecast shows ${fmt(eom, s)} by month end.`);
        lines.push("");
        lines.push(`• Lowest point: ${fmt(ctx.forecast.lowestBalance, s)} on ${ctx.forecast.lowestDateLabel}`);
        lines.push(`• Safety buffer needed: ${fmt(buffer, s)}`);
        lines.push(`• ${daysLeft} days left — try to keep spending below ${fmt(Math.max(eom - buffer, 0) / Math.max(daysLeft, 1), s)}/day`);
        return { answer: lines.join("\n"), verdict: "maybe", tip: "Avoid non-essential spending for the rest of this month." };
      }

      lines.push(`**It's going to be very tight.** Your forecast shows your balance dipping to ${fmt(ctx.forecast.lowestBalance, s)} by ${ctx.forecast.lowestDateLabel}.`);
      lines.push("");
      lines.push(`• Estimated month-end balance: ${fmt(eom, s)}`);
      lines.push(`• Consider postponing any non-essential spending`);
      lines.push(`• Or transfer funds from another account if possible`);
      return { answer: lines.join("\n"), verdict: "no", tip: "Use the What-If simulator to see the impact of cutting a specific expense." };
    }

    // ─── NET WORTH ───
    case "net_worth_question": {
      const lines = [`**Your net worth: ${fmt(ctx.totalNetWorth, s)}**`];
      lines.push("");
      lines.push(`• Liquid balance: ${fmt(ctx.liquidBalance, s)}`);
      lines.push(`• Salary account: ${fmt(ctx.spendableBalance, s)}`);
      if (totalLoansOutstanding > 0) {
        lines.push(`• Loan balance: -${fmt(totalLoansOutstanding, s)}`);
      }
      lines.push(`• Total: ${fmt(ctx.totalNetWorth, s)}`);

      return { answer: lines.join("\n"), verdict: "info" };
    }

    // ─── BALANCE ───
    case "balance_question": {
      const lines = [`**Your balances:**`];
      lines.push("");
      lines.push(`• Salary account: ${fmt(ctx.spendableBalance, s)}`);
      lines.push(`• Liquid balance (all spendable): ${fmt(ctx.liquidBalance, s)}`);
      lines.push(`• Net worth: ${fmt(ctx.totalNetWorth, s)}`);
      if (ctx.forecast.daysUntilRisk <= 14) {
        lines.push("");
        lines.push(`⚠️ Watch out — your forecast shows a dip to ${fmt(ctx.forecast.lowestBalance, s)} in ${ctx.forecast.daysUntilRisk} days.`);
      }

      return { answer: lines.join("\n"), verdict: "info" };
    }

    // ─── UNKNOWN ───
    default: {
      // Last resort — if there's an amount, try affordability
      if (amount) {
        const afterPurchase = ctx.spendableBalance - amount;
        if (afterPurchase > buffer * 2) {
          return {
            answer: `If you're asking about spending ${fmt(amount, s)} — **yes, you can afford it.** Your balance would be ${fmt(afterPurchase, s)} after, well above your ${fmt(buffer, s)} safety buffer.`,
            verdict: "yes",
          };
        } else if (afterPurchase > 0) {
          return {
            answer: `If you're asking about spending ${fmt(amount, s)} — **it would be tight.** Your balance would drop to ${fmt(afterPurchase, s)}, close to your ${fmt(buffer, s)} safety buffer.`,
            verdict: "maybe",
          };
        } else {
          return {
            answer: `If you're asking about spending ${fmt(amount, s)} — **that's more than your current balance of ${fmt(ctx.spendableBalance, s)}.**`,
            verdict: "no",
          };
        }
      }

      return {
        answer: `I'm not sure what you mean, but here's what I can help with:\n\n• **"Can I buy a watch for ${s}5,000?"** — instant affordability check\n• **"When can I afford a car for ${s}1,50,000?"** — savings timeline\n• **"How much more do I need for X?"** — shortfall calculator\n• **"Can I afford an EMI of ${s}5,000?"** — loan feasibility\n• **"How much can I spend this month?"** — safe budget\n• **"How am I doing financially?"** — full health report\n• **"Where does my money go?"** — spending breakdown\n• **"Will I be okay by month end?"** — forecast check\n• **"What about my loans?"** — debt overview\n• **"How are my goals?"** — progress tracker\n\nJust ask naturally — I'll figure it out!`,
        verdict: "info",
      };
    }
  }
}
