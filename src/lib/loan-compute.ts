import type { Loan } from "./types";

// ── Amortization schedule entry ──
export interface AmortizationEntry {
  month: number;
  date: string; // "YYYY-MM"
  payment: number;
  principal: number;
  interest: number;
  balance: number;
}

export interface LoanSummary {
  totalPayable: number;
  totalInterest: number;
  monthsRemaining: number;
  payoffDate: string; // "YYYY-MM"
  schedule: AmortizationEntry[];
  effectiveRate: number; // annual % actually used (given or derived)
}

export interface EarlyPayoffScenario {
  extraMonthly: number;
  monthsRemaining: number;
  payoffDate: string;
  totalPayable: number;
  totalInterest: number;
  monthsSaved: number;
  interestSaved: number;
}

/**
 * Derive the annual interest rate from principal, EMI, and tenure using Newton-Raphson.
 * EMI = P × r × (1+r)^n / ((1+r)^n − 1)  where r = monthly rate, n = months.
 * Returns annual % (e.g. 8.5 for 8.5%). Returns 0 if derivation isn't possible.
 */
export function estimateInterestRate(
  principal: number,
  emi: number,
  tenureMonths: number
): number {
  if (principal <= 0 || emi <= 0 || tenureMonths <= 0) return 0;
  // If EMI exactly covers principal / months → 0% interest
  const zeroInterestEmi = principal / tenureMonths;
  if (Math.abs(emi - zeroInterestEmi) < 0.5) return 0;
  // EMI must be greater than zero-interest EMI for positive rate
  if (emi <= zeroInterestEmi) return 0;

  // Newton-Raphson: find r where f(r) = EMI - P*r*(1+r)^n / ((1+r)^n - 1) = 0
  let r = 0.01; // initial guess: 1% monthly (12% annual)
  for (let i = 0; i < 100; i++) {
    const rn = Math.pow(1 + r, tenureMonths);
    const f = emi - (principal * r * rn) / (rn - 1);
    // derivative: df/dr
    const rn1 = Math.pow(1 + r, tenureMonths - 1);
    const denom = rn - 1;
    const df =
      -(principal * (rn + r * tenureMonths * rn1) * denom -
        principal * r * rn * tenureMonths * rn1) /
      (denom * denom);
    if (Math.abs(df) < 1e-12) break;
    const rNew = r - f / df;
    if (rNew <= 0) {
      r = r / 2; // prevent negative rate, halve instead
      continue;
    }
    if (Math.abs(rNew - r) < 1e-10) {
      r = rNew;
      break;
    }
    r = rNew;
  }
  const annualPct = r * 12 * 100;
  return annualPct > 0 && annualPct < 100
    ? Math.round(annualPct * 100) / 100
    : 0;
}

/**
 * Resolve the effective monthly rate for a loan.
 * Uses the explicit interestRate if > 0, otherwise derives from principal/emi/tenure.
 * Caps derived rate at 36% to avoid unreasonable results from mismatched inputs.
 */
function resolveMonthlyRate(loan: Loan): { monthlyRate: number; annualRate: number } {
  if (loan.interestRate > 0) {
    return {
      monthlyRate: loan.interestRate / 100 / 12,
      annualRate: loan.interestRate,
    };
  }
  const tenureMonths = (loan.tenureYears || 0) * 12;
  // Sanity check: if EMI pays off the outstanding in fewer months than tenure,
  // the tenure is stale/wrong — skip derivation to avoid absurd rates
  const simpleMonths = loan.emiAmount > 0 ? Math.ceil(loan.outstandingBalance / loan.emiAmount) : 0;
  if (tenureMonths <= 0 || simpleMonths <= 0 || simpleMonths > tenureMonths * 1.5) {
    // Tenure is too short for this EMI — derivation would be unreliable
    return { monthlyRate: 0, annualRate: 0 };
  }
  const derived = estimateInterestRate(loan.principalAmount, loan.emiAmount, tenureMonths);
  // Cap at 36% annual to prevent unreasonable derived rates
  const capped = Math.min(derived, 36);
  return {
    monthlyRate: capped / 100 / 12,
    annualRate: capped,
  };
}

/**
 * Generate full amortization schedule for a loan from its current outstanding balance.
 */
export function computeAmortization(loan: Loan, now?: Date): LoanSummary {
  const today = now ?? new Date();
  const { monthlyRate, annualRate } = resolveMonthlyRate(loan);
  let balance = loan.outstandingBalance;
  const emi = loan.emiAmount;
  const schedule: AmortizationEntry[] = [];

  let month = 0;
  let totalPaid = 0;

  while (balance > 0.5 && month < 600) {
    // cap at 50 years
    month++;
    const d = new Date(today.getFullYear(), today.getMonth() + month, 1);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

    const interest = balance * monthlyRate;
    const payment = Math.min(emi, balance + interest);
    const principal = payment - interest;
    balance = Math.max(balance - principal, 0);
    totalPaid += payment;

    schedule.push({
      month,
      date: dateKey,
      payment: Math.round(payment * 100) / 100,
      principal: Math.round(principal * 100) / 100,
      interest: Math.round(interest * 100) / 100,
      balance: Math.round(balance * 100) / 100,
    });
  }

  const lastEntry = schedule[schedule.length - 1];
  return {
    totalPayable: Math.round(totalPaid),
    totalInterest: Math.round(totalPaid - loan.outstandingBalance),
    monthsRemaining: month,
    payoffDate: lastEntry?.date ?? "",
    schedule,
    effectiveRate: annualRate,
  };
}

/**
 * Compute early payoff scenarios with extra monthly payments.
 */
export function computeEarlyPayoff(
  loan: Loan,
  extraAmounts: number[],
  now?: Date
): EarlyPayoffScenario[] {
  const baseline = computeAmortization(loan, now);
  const today = now ?? new Date();
  const { monthlyRate } = resolveMonthlyRate(loan);

  return extraAmounts.map((extra) => {
    let balance = loan.outstandingBalance;
    const totalEmi = loan.emiAmount + extra;
    let month = 0;
    let totalPaid = 0;

    while (balance > 0.5 && month < 600) {
      month++;
      const interest = balance * monthlyRate;
      const payment = Math.min(totalEmi, balance + interest);
      const principal = payment - interest;
      balance = Math.max(balance - principal, 0);
      totalPaid += payment;
    }

    const d = new Date(today.getFullYear(), today.getMonth() + month, 1);
    const payoffDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

    return {
      extraMonthly: extra,
      monthsRemaining: month,
      payoffDate,
      totalPayable: Math.round(totalPaid),
      totalInterest: Math.round(totalPaid - loan.outstandingBalance),
      monthsSaved: baseline.monthsRemaining - month,
      interestSaved: baseline.totalInterest - Math.round(totalPaid - loan.outstandingBalance),
    };
  });
}

/**
 * Format months into readable "X yr Y mo" string.
 */
export function formatDuration(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m} mo`;
  if (m === 0) return `${y} yr`;
  return `${y} yr ${m} mo`;
}

/**
 * Format a "YYYY-MM" key into a readable date like "Mar 2028".
 */
export function formatPayoffDate(dateKey: string): string {
  const [y, m] = dateKey.split("-");
  const d = new Date(Number(y), Number(m) - 1);
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}
