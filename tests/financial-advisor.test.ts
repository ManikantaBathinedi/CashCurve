import { describe, it, expect } from "vitest";
import { askAdvisor, type FinancialContext } from "../src/lib/financial-advisor";

// ── Default healthy context ──
function ctx(overrides: Partial<FinancialContext> = {}): FinancialContext {
  return {
    spendableBalance: 50000,
    liquidBalance: 80000,
    totalNetWorth: 200000,
    avgMonthlyExpenses: 30000,
    avgMonthlyIncome: 60000,
    currentMonthExpenses: 15000,
    currentMonthIncome: 60000,
    currentMonthNet: 45000,
    lastMonthExpenses: 28000,
    lastMonthIncome: 55000,
    savingsRate: 40,
    runwayMonths: 1.7,
    financialScore: 72,
    forecast: {
      daysUntilRisk: 31,
      lowestBalance: 25000,
      lowestDateLabel: "Apr 10",
      endOfMonthBalance: 35000,
      bufferStatus: "healthy",
      safeUntilLabel: "30+ days",
    },
    recurringTotal: 18000,
    recurringCount: 5,
    upcomingBills7Days: 2,
    dailyAvgSpend: 1000,
    currencySymbol: "₹",
    categoryBreakdown: [
      { name: "Housing", value: 12000, pct: 40 },
      { name: "Food & Dining", value: 8000, pct: 27 },
      { name: "Transport", value: 5000, pct: 17 },
    ],
    goals: [
      { name: "Emergency Fund", targetAmount: 100000, currentAmount: 40000, monthlyContribution: 5000 },
    ],
    loans: [
      { name: "Personal Loan", outstandingBalance: 50000, emiAmount: 5000 },
    ],
    ...overrides,
  };
}

// ── Amount extraction ──
describe("Amount extraction", () => {
  it("parses plain numbers", () => {
    const r = askAdvisor("Can I buy a watch for 5000?", ctx());
    expect(r.verdict).not.toBe("info"); // means amount was recognized
  });

  it("parses comma-separated numbers", () => {
    const r = askAdvisor("Can I buy a car for 1,50,000?", ctx());
    expect(r.answer).toContain("1,50,000");
  });

  it("parses lakh notation", () => {
    const r = askAdvisor("When can I afford something for 1.5 lakh?", ctx());
    expect(r.verdict).not.toBe("info");
  });

  it("parses K notation", () => {
    const r = askAdvisor("Can I spend 25k on a phone?", ctx());
    expect(r.answer).toContain("25,000");
  });

  it("parses ₹ prefix", () => {
    const r = askAdvisor("Can I buy ₹10000 shoes?", ctx());
    expect(r.verdict).not.toBe("info");
  });

  it("asks for amount when none provided", () => {
    const r = askAdvisor("Can I buy a watch?", ctx());
    expect(r.verdict).toBe("info");
    expect(r.answer).toContain("price");
  });
});

// ── Can afford now (can_afford_now) ──
describe("Can I afford X right now?", () => {
  it("says yes for small affordable amount with rich detail", () => {
    const r = askAdvisor("Can I buy a watch for 2000?", ctx());
    expect(r.verdict).toBe("yes");
    expect(r.answer).toContain("Yes");
    expect(r.answer).toContain("balance after");
    expect(r.answer).toContain("Safety buffer");
  });

  it("says no when amount exceeds balance with how-to-get-there", () => {
    const r = askAdvisor("Can I buy a bike for 60000?", ctx({ spendableBalance: 10000 }));
    expect(r.verdict).toBe("no");
    expect(r.answer).toContain("Not right now");
    expect(r.answer).toContain("How to get there");
  });

  it("says no when forecast is already risky", () => {
    const r = askAdvisor("Should I buy a laptop for 40000?", ctx({
      spendableBalance: 50000,
      forecast: {
        daysUntilRisk: 5,
        lowestBalance: 2000,
        lowestDateLabel: "Apr 3",
        endOfMonthBalance: 5000,
        bufferStatus: "risky",
        safeUntilLabel: "Apr 3",
      },
    }));
    expect(r.verdict).toBe("no");
    expect(r.answer).toContain("already at risk");
  });

  it("says maybe for borderline amount", () => {
    const r = askAdvisor("Can I spend 36000 on furniture?", ctx({
      forecast: {
        ...ctx().forecast,
        lowestBalance: 50000,
      },
    }));
    expect(r.verdict).toBe("maybe");
    expect(r.answer).toContain("tight");
  });

  it("handles 'should I' phrasing", () => {
    const r = askAdvisor("Should I get a new phone for 3000?", ctx());
    expect(r.verdict).toBe("yes");
  });

  it("handles 'is it safe to' phrasing", () => {
    const r = askAdvisor("Is it safe to spend 5000 on dinner?", ctx());
    expect(r.verdict).toBe("yes");
  });

  it("extracts item name from question", () => {
    const r = askAdvisor("Can I buy a new gaming laptop for 50000?", ctx({ spendableBalance: 200000 }));
    expect(r.answer).toContain("gaming laptop");
  });
});

// ── When can I afford (when_can_afford) ──
describe("When can I afford X?", () => {
  it("says right now if already affordable", () => {
    const r = askAdvisor("When can I buy a watch for 5000?", ctx());
    expect(r.verdict).toBe("yes");
    expect(r.answer).toContain("Right now");
  });

  it("calculates months and shows target date", () => {
    const r = askAdvisor("When can I buy a car for 150000?", ctx());
    expect(r.answer).toContain("month");
    expect(r.answer).toContain("Already available");
    expect(r.answer).toContain("monthly surplus");
  });

  it("warns when spending > income", () => {
    const r = askAdvisor("When can I afford a house for 5000000?", ctx({
      avgMonthlyIncome: 25000,
      avgMonthlyExpenses: 30000,
    }));
    expect(r.verdict).toBe("no");
    expect(r.answer).toContain("expenses");
  });

  it("handles 'how long until' phrasing", () => {
    const r = askAdvisor("How long until I can buy a laptop for 80000?", ctx());
    expect(r.answer).toContain("month");
  });

  it("handles 'how soon' phrasing", () => {
    const r = askAdvisor("How soon can I afford a vacation for 30000?", ctx());
    expect(r.verdict).not.toBe("info");
  });
});

// ── How much can I spend ──
describe("How much can I spend?", () => {
  it("returns detailed safe spending amount", () => {
    const r = askAdvisor("How much can I spend this month?", ctx());
    expect(["yes", "maybe"]).toContain(r.verdict);
    expect(r.answer).toContain("safely spend");
    expect(r.answer).toContain("Current balance");
    expect(r.answer).toContain("lowest point");
  });

  it("says hold off when budget is tight", () => {
    const r = askAdvisor("What can I afford to spend?", ctx({
      spendableBalance: 5000,
      avgMonthlyExpenses: 30000,
      forecast: {
        daysUntilRisk: 3,
        lowestBalance: 1000,
        lowestDateLabel: "Apr 2",
        endOfMonthBalance: 2000,
        bufferStatus: "risky",
        safeUntilLabel: "Apr 2",
      },
    }));
    expect(r.verdict).toBe("no");
    expect(r.answer).toContain("tight");
  });
});

// ── Financial health ──
describe("Financial health questions", () => {
  it("gives detailed healthy assessment", () => {
    const r = askAdvisor("How am I doing financially?", ctx());
    expect(r.verdict).toBe("yes");
    expect(r.answer).toContain("Money");
    expect(r.answer).toContain("Monthly Flow");
    expect(r.answer).toContain("Forecast");
    expect(r.answer).toContain("Financial Score");
  });

  it("gives warning for tight status", () => {
    const r = askAdvisor("Am I okay?", ctx({
      forecast: { ...ctx().forecast, bufferStatus: "tight" },
    }));
    expect(r.verdict).toBe("maybe");
  });

  it("gives risk for risky status", () => {
    const r = askAdvisor("How's my finance?", ctx({
      forecast: { ...ctx().forecast, bufferStatus: "risky", daysUntilRisk: 5 },
    }));
    expect(r.verdict).toBe("no");
  });

  it("includes financial score", () => {
    const r = askAdvisor("How am I doing?", ctx());
    expect(r.answer).toContain("72/100");
  });

  it("responds to 'give me a summary'", () => {
    const r = askAdvisor("Give me a financial summary", ctx());
    expect(r.answer).toContain("Money");
  });
});

// ── Savings question ──
describe("Savings questions", () => {
  it("reports savings rate with breakdown", () => {
    const r = askAdvisor("How much am I saving?", ctx());
    expect(r.answer).toContain("40%");
    expect(r.answer).toContain("Monthly income");
    expect(r.answer).toContain("surplus");
    expect(r.verdict).toBe("yes"); // 40% > 20%
  });

  it("warns for low savings rate", () => {
    const r = askAdvisor("What's my savings rate?", ctx({ savingsRate: 8 }));
    expect(r.verdict).toBe("no"); // < 10%
    expect(r.answer).toContain("below 10%");
  });

  it("shows goal contributions", () => {
    const r = askAdvisor("Am I saving enough?", ctx());
    expect(r.answer).toContain("goal");
    expect(r.answer).toContain("5,000");
  });
});

// ── Runway question ──
describe("Runway questions", () => {
  it("reports runway with details", () => {
    const r = askAdvisor("How long will my money last?", ctx({ runwayMonths: 5 }));
    expect(r.answer).toContain("month");
    expect(r.answer).toContain("Salary account");
    expect(r.answer).toContain("Daily burn rate");
    expect(r.verdict).toBe("yes"); // >= 3
  });

  it("warns for short runway", () => {
    const r = askAdvisor("Will I run out of money?", ctx({ runwayMonths: 0.5 }));
    expect(r.verdict).toBe("no");
  });
});

// ── Expense question ──
describe("Expense questions", () => {
  it("reports current spending with projection", () => {
    const r = askAdvisor("How much am I spending?", ctx());
    expect(r.verdict).toBe("info");
    expect(r.answer).toContain("15,000");
    expect(r.answer).toContain("Projected");
    expect(r.answer).toContain("Daily average");
  });

  it("shows top categories", () => {
    const r = askAdvisor("What are my expenses?", ctx());
    expect(r.answer).toContain("Housing");
    expect(r.answer).toContain("Food & Dining");
  });

  it("warns when overspending", () => {
    const r = askAdvisor("How much am I spending?", ctx({ currentMonthExpenses: 35000 }));
    expect(r.answer).toContain("more");
  });
});

// ── Balance question ──
describe("Balance questions", () => {
  it("reports all balances", () => {
    const r = askAdvisor("What's my balance?", ctx());
    expect(r.answer).toContain("50,000");
    expect(r.answer).toContain("80,000");
    expect(r.answer).toContain("2,00,000");
  });

  it("warns about upcoming risk", () => {
    const r = askAdvisor("What's my balance?", ctx({
      forecast: { ...ctx().forecast, daysUntilRisk: 5, lowestBalance: 2000 },
    }));
    expect(r.answer).toContain("Watch out");
  });
});

// ── Top expenses ──
describe("Where does my money go?", () => {
  it("shows category breakdown", () => {
    const r = askAdvisor("Where does my money go?", ctx());
    expect(r.verdict).toBe("info");
    expect(r.answer).toContain("Housing");
    expect(r.answer).toContain("12,000");
    expect(r.answer).toContain("40%");
  });

  it("handles 'biggest expense' phrasing", () => {
    const r = askAdvisor("What's my biggest expense?", ctx());
    expect(r.answer).toContain("Housing");
  });

  it("handles empty category breakdown", () => {
    const r = askAdvisor("Where does my money go?", ctx({ categoryBreakdown: [] }));
    expect(r.answer).toContain("No expense data");
  });
});

// ── How much more do I need ──
describe("How much more do I need?", () => {
  it("says already have enough when affordable", () => {
    const r = askAdvisor("How much more do I need to buy a watch for 5000?", ctx());
    expect(r.verdict).toBe("yes");
    expect(r.answer).toContain("already have enough");
  });

  it("calculates shortfall with timeline", () => {
    const r = askAdvisor("How much more I need to buy a car for 150000?", ctx());
    expect(r.answer).toContain("more");
    expect(r.answer).toContain("Shortfall");
    expect(r.answer).toContain("Price");
  });

  it("handles 'how much i need' phrasing", () => {
    const r = askAdvisor("how much i need to buy a bike for 80000?", ctx());
    expect(r.answer).toContain("more");
  });
});

// ── EMI check ──
describe("EMI check", () => {
  it("approves affordable EMI", () => {
    const r = askAdvisor("Can I afford an EMI of 3000?", ctx());
    expect(r.verdict).toBe("yes");
    expect(r.answer).toContain("monthly income");
    expect(r.answer).toContain("Current EMIs");
  });

  it("warns about heavy EMI", () => {
    const r = askAdvisor("Can I take an EMI of 25000?", ctx());
    expect(r.verdict).toBe("no");
    expect(r.answer).toContain("too heavy");
  });

  it("handles 'installment' phrasing", () => {
    const r = askAdvisor("Can I handle a monthly installment of 5000?", ctx());
    expect(r.verdict).not.toBe("info");
  });

  it("handles no existing loans", () => {
    const r = askAdvisor("Can I afford an EMI of 5000?", ctx({ loans: [] }));
    expect(r.verdict).toBe("yes");
  });
});

// ── Compare months ──
describe("Month comparison", () => {
  it("compares to last month", () => {
    const r = askAdvisor("Am I spending more than last month?", ctx());
    expect(r.answer).toContain("This month vs last month");
    expect(r.answer).toContain("Income");
    expect(r.answer).toContain("Expenses");
  });
});

// ── Goals ──
describe("Goal questions", () => {
  it("shows goal progress", () => {
    const r = askAdvisor("How are my goals?", ctx());
    expect(r.answer).toContain("Emergency Fund");
    expect(r.answer).toContain("40,000");
    expect(r.answer).toContain("1,00,000");
  });

  it("handles no goals", () => {
    const r = askAdvisor("What about my goals?", ctx({ goals: [] }));
    expect(r.answer).toContain("don't have any goals");
  });
});

// ── Loans ──
describe("Loan questions", () => {
  it("shows loan details", () => {
    const r = askAdvisor("What about my loans?", ctx());
    expect(r.answer).toContain("Personal Loan");
    expect(r.answer).toContain("50,000");
    expect(r.answer).toContain("Total EMIs");
  });

  it("handles no loans", () => {
    const r = askAdvisor("Do I have any debt?", ctx({ loans: [] }));
    expect(r.answer).toContain("debt-free");
    expect(r.verdict).toBe("yes");
  });
});

// ── Bills ──
describe("Bill questions", () => {
  it("shows recurring bills info", () => {
    const r = askAdvisor("What bills are coming up?", ctx());
    expect(r.answer).toContain("18,000");
    expect(r.answer).toContain("5 bill");
    expect(r.answer).toContain("next 7 days");
  });

  it("handles no bills", () => {
    const r = askAdvisor("What are my recurring bills?", ctx({ recurringCount: 0 }));
    expect(r.answer).toContain("No recurring bills");
  });
});

// ── Month end ──
describe("Month end questions", () => {
  it("says fine when forecast is healthy", () => {
    const r = askAdvisor("Will I be okay by month end?", ctx());
    expect(r.verdict).toBe("yes");
    expect(r.answer).toContain("fine");
    expect(r.answer).toContain("month-end");
  });

  it("warns when tight", () => {
    const r = askAdvisor("Can I survive this month?", ctx({
      forecast: {
        ...ctx().forecast,
        endOfMonthBalance: 3000,
        daysUntilRisk: 10,
        lowestBalance: 1000,
        lowestDateLabel: "Apr 5",
        bufferStatus: "risky",
        safeUntilLabel: "Apr 5",
      },
    }));
    expect(r.verdict).toBe("maybe");
    expect(r.answer).toContain("tight");
  });
});

// ── Net worth ──
describe("Net worth questions", () => {
  it("shows net worth breakdown", () => {
    const r = askAdvisor("What's my net worth?", ctx());
    expect(r.answer).toContain("2,00,000");
    expect(r.answer).toContain("Liquid balance");
    expect(r.answer).toContain("Salary account");
  });
});

// ── Unknown with amount (fuzzy fallback) ──
describe("Unknown questions with amount", () => {
  it("gives affordability answer when amount detected", () => {
    const r = askAdvisor("50000 watch", ctx());
    expect(r.verdict).not.toBe("info");
  });
});

// ── Unknown intent fallback ──
describe("Unknown questions", () => {
  it("returns rich suggestion list", () => {
    const r = askAdvisor("What color is the sky?", ctx());
    expect(r.verdict).toBe("info");
    expect(r.answer).toContain("Can I buy");
    expect(r.answer).toContain("Where does my money go");
    expect(r.answer).toContain("EMI");
  });
});

// ── Edge cases ──
describe("Edge cases", () => {
  it("handles zero income gracefully", () => {
    const r = askAdvisor("Can I buy a watch for 5000?", ctx({
      avgMonthlyIncome: 0,
      spendableBalance: 50000,
    }));
    expect(r.verdict).toBeDefined();
  });

  it("handles zero expenses gracefully", () => {
    const r = askAdvisor("How much can I spend?", ctx({ avgMonthlyExpenses: 0 }));
    expect(r.verdict).toBeDefined();
  });

  it("handles negative net balance", () => {
    const r = askAdvisor("How am I doing?", ctx({
      spendableBalance: -5000,
      forecast: { ...ctx().forecast, bufferStatus: "risky", daysUntilRisk: 0 },
    }));
    expect(r.verdict).toBe("no");
  });
});
