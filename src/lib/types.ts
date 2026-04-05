// ── Domain Types ──

export type InvestmentAssetClass =
  | "Stocks"
  | "Mutual Funds"
  | "Gold"
  | "Silver"
  | "Fixed Deposit"
  | "Bonds"
  | "Crypto"
  | "Real Estate"
  | "Other";

export const ASSET_CLASSES: InvestmentAssetClass[] = [
  "Stocks",
  "Mutual Funds",
  "Gold",
  "Silver",
  "Fixed Deposit",
  "Bonds",
  "Crypto",
  "Real Estate",
  "Other",
];

export interface InvestmentHolding {
  id: string;
  name: string; // e.g. "AAPL", "SBI Bluechip Fund", "Gold 24K"
  assetClass: InvestmentAssetClass;
  units: number;
  buyPrice: number; // price per unit at purchase
  currentPrice: number; // current price per unit
  buyDate: string; // ISO
  maturityDate?: string; // ISO — for FDs, bonds
  monthlyContribution?: number; // recurring monthly investment (SIP, etc.)
  notes?: string;
}

export interface Account {
  id: string;
  name: string;
  institution: string;
  type: "checking" | "savings" | "credit" | "investment" | "loan" | "cash";
  balance: number; // current balance as entered by user
  balanceUpdatedAt: string; // ISO — when balance was last set; only txns after this affect displayed balance
  billingDay?: number; // credit card statement generation day (1-28)
  paymentDueDay?: number; // credit card payment due day (1-28)
  createdAt: string; // ISO
}

export interface Transaction {
  id: string;
  accountId: string;
  date: string; // ISO
  description: string;
  amount: number; // positive = income, negative = expense
  category: TransactionCategory;
  isRecurring: boolean;
  flag?: "unusual" | "anomaly";
}

export type TransactionCategory =
  | "Housing"
  | "Food & Dining"
  | "Transport"
  | "Shopping"
  | "Subscriptions"
  | "Utilities"
  | "Healthcare"
  | "Medicines"
  | "Insurance"
  | "Fuel"
  | "Personal Care"
  | "EMI / Loan"
  | "Entertainment"
  | "Education"
  | "Salary"
  | "Freelance"
  | "Dividends"
  | "Interest"
  | "Rental Income"
  | "Other Income"
  | "Transfer"
  | "Other";

export const EXPENSE_CATEGORIES: TransactionCategory[] = [
  "Housing",
  "Food & Dining",
  "Transport",
  "Fuel",
  "Shopping",
  "Subscriptions",
  "Utilities",
  "Healthcare",
  "Medicines",
  "Insurance",
  "Personal Care",
  "EMI / Loan",
  "Entertainment",
  "Education",
  "Other",
];

export const INCOME_CATEGORIES: TransactionCategory[] = [
  "Salary",
  "Freelance",
  "Dividends",
  "Interest",
  "Rental Income",
  "Other Income",
];

export const ALL_CATEGORIES: TransactionCategory[] = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
  "Transfer",
];

export interface Goal {
  id: string;
  name: string;
  icon: string; // lucide icon name
  targetAmount: number;
  currentAmount: number;
  monthlyContribution: number;
  targetDate?: string; // ISO, optional
  color: "safe" | "chart-2" | "chart-4" | "caution" | "risk";
  createdAt: string;
}

export interface Alert {
  id: string;
  type: "safe" | "caution" | "risk" | "info";
  title: string;
  description: string;
  timestamp: string; // ISO
  actionable: boolean;
  read: boolean;
}

// ── Loan Types ──

export type LoanType = "Home" | "Auto" | "Student" | "Personal" | "Credit Card" | "Business" | "Other";

export const LOAN_TYPES: LoanType[] = ["Home", "Auto", "Student", "Personal", "Credit Card", "Business", "Other"];

export interface Loan {
  id: string;
  name: string;
  type: LoanType;
  principalAmount: number;       // original loan amount
  outstandingBalance: number;    // current remaining balance
  interestRate: number;          // annual % (e.g. 8.5) — 0 if unknown
  emiAmount: number;             // monthly EMI
  emiDay: number;                // day of month EMI is debited (1-28)
  tenureYears: number;           // total loan tenure in years
  startDate: string;             // ISO — when loan was taken
  accountId: string;             // linked account for EMI deductions
  createdAt: string;             // ISO
}

// ── Derived/Computed Types ──

export interface PortfolioSummary {
  totalInvested: number;
  totalCurrentValue: number;
  totalGainLoss: number;
  totalGainLossPct: number;
  allocationByClass: { name: InvestmentAssetClass; value: number; pct: number; color: string }[];
}

export interface MonthlySnapshot {
  month: string; // "YYYY-MM"
  label: string; // "Jan", "Feb", etc.
  income: number;
  expenses: number;
  net: number;
}

export interface CategoryBreakdown {
  name: TransactionCategory;
  value: number;
  pct: number;
  color: string;
}

export interface ScenarioResult {
  scoreDelta: number;
  runwayMonths: number;
  monthlyNetDelta: number;
}

// ── Forecast Types ──

export interface ForecastDay {
  date: string; // ISO date string (YYYY-MM-DD)
  dayLabel: string; // "Mar 22", "Mar 23", etc.
  balance: number;
  events: string[]; // e.g. ["Rent", "Salary"]
  isToday: boolean;
  isSalaryDay: boolean;
  isLowPoint: boolean;
}

export interface Forecast {
  days: ForecastDay[];
  safeUntilDate: string | null; // date when balance drops below buffer, or null if always safe
  safeUntilLabel: string; // "Apr 15" or "30+ days"
  daysUntilRisk: number; // days from today, or 31 if safe
  lowestBalance: number;
  lowestDate: string;
  lowestDateLabel: string;
  endOfMonthBalance: number;
  riskWindow: { start: string; end: string } | null; // contiguous low-balance period
  riskWindowLabel: string; // "Mar 24–27" or "None"
  bufferStatus: "healthy" | "tight" | "risky";
}

// ── Date helpers (timezone-safe) ──

/** Returns today's date as "YYYY-MM-DD" in the user's local timezone */
export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Converts a "YYYY-MM-DD" date-input value to an ISO string at noon UTC (safe for ±12h offsets) */
export function dateInputToISO(dateStr: string): string {
  return dateStr + "T12:00:00.000Z";
}
