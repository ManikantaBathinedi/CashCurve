import type { Account, Transaction, Goal, Alert } from "./types";

// ── Helper ──
let _id = 0;
function id() {
  return `seed-${++_id}`;
}

function d(daysAgo: number) {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  return dt.toISOString();
}

// ── Accounts ──
export const seedAccounts: Account[] = [
  { id: id(), name: "Checking", institution: "Chase", type: "checking", balance: 4820, balanceUpdatedAt: d(180), createdAt: d(180) },
  { id: id(), name: "Savings", institution: "Ally", type: "savings", balance: 12340, balanceUpdatedAt: d(180), createdAt: d(180) },
  { id: id(), name: "Credit Card", institution: "Amex", type: "credit", balance: -1890, balanceUpdatedAt: d(120), createdAt: d(120) },
];

const checkingId = seedAccounts[0].id;
const savingsId = seedAccounts[1].id;
const creditId = seedAccounts[2].id;

// ── Transactions (last ~6 months) ──
export const seedTransactions: Transaction[] = [
  // ── March (current month) ──
  { id: id(), accountId: checkingId, date: d(1), description: "Whole Foods", amount: -86, category: "Food & Dining", isRecurring: false },
  { id: id(), accountId: creditId, date: d(2), description: "Amazon", amount: -124, category: "Shopping", isRecurring: false, flag: "unusual" },
  { id: id(), accountId: checkingId, date: d(2), description: "Uber", amount: -32, category: "Transport", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(3), description: "Netflix", amount: -15, category: "Subscriptions", isRecurring: true },
  { id: id(), accountId: creditId, date: d(4), description: "DoorDash", amount: -48, category: "Food & Dining", isRecurring: false, flag: "unusual" },
  { id: id(), accountId: checkingId, date: d(5), description: "Gas Station", amount: -55, category: "Transport", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(7), description: "Salary deposit", amount: 4200, category: "Salary", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(10), description: "Freelance payment", amount: 2040, category: "Freelance", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(12), description: "Electric bill", amount: -142, category: "Utilities", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(15), description: "Internet", amount: -79, category: "Utilities", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(1), description: "Rent payment", amount: -1800, category: "Housing", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(8), description: "Spotify", amount: -11, category: "Subscriptions", isRecurring: true },
  { id: id(), accountId: creditId, date: d(6), description: "Target", amount: -67, category: "Shopping", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(9), description: "Gym membership", amount: -50, category: "Healthcare", isRecurring: true },
  { id: id(), accountId: creditId, date: d(3), description: "Movie tickets", amount: -34, category: "Entertainment", isRecurring: false },
  { id: id(), accountId: savingsId, date: d(7), description: "Savings transfer", amount: 450, category: "Transfer", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(11), description: "Coffee shop", amount: -18, category: "Food & Dining", isRecurring: false },
  { id: id(), accountId: creditId, date: d(14), description: "Clothing store", amount: -89, category: "Shopping", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(13), description: "Pharmacy", amount: -24, category: "Healthcare", isRecurring: false },

  // ── February ──
  { id: id(), accountId: checkingId, date: d(30), description: "Salary deposit", amount: 4200, category: "Salary", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(35), description: "Freelance payment", amount: 2040, category: "Freelance", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(30), description: "Rent payment", amount: -1800, category: "Housing", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(32), description: "Grocery run", amount: -195, category: "Food & Dining", isRecurring: false },
  { id: id(), accountId: creditId, date: d(34), description: "Amazon", amount: -78, category: "Shopping", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(36), description: "Electric bill", amount: -138, category: "Utilities", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(37), description: "Internet", amount: -79, category: "Utilities", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(38), description: "Gas Station", amount: -62, category: "Transport", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(39), description: "Netflix", amount: -15, category: "Subscriptions", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(40), description: "Spotify", amount: -11, category: "Subscriptions", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(41), description: "Gym membership", amount: -50, category: "Healthcare", isRecurring: true },
  { id: id(), accountId: creditId, date: d(33), description: "Restaurant", amount: -92, category: "Food & Dining", isRecurring: false },
  { id: id(), accountId: creditId, date: d(42), description: "Uber rides", amount: -45, category: "Transport", isRecurring: false },
  { id: id(), accountId: savingsId, date: d(30), description: "Savings transfer", amount: 450, category: "Transfer", isRecurring: true },

  // ── January ──
  { id: id(), accountId: checkingId, date: d(60), description: "Salary deposit", amount: 4200, category: "Salary", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(65), description: "Freelance payment", amount: 1700, category: "Freelance", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(60), description: "Rent payment", amount: -1800, category: "Housing", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(62), description: "Grocery run", amount: -175, category: "Food & Dining", isRecurring: false },
  { id: id(), accountId: creditId, date: d(64), description: "Electronics", amount: -230, category: "Shopping", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(66), description: "Electric bill", amount: -155, category: "Utilities", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(67), description: "Gas Station", amount: -58, category: "Transport", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(68), description: "Netflix", amount: -15, category: "Subscriptions", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(69), description: "Gym membership", amount: -50, category: "Healthcare", isRecurring: true },
  { id: id(), accountId: savingsId, date: d(60), description: "Savings transfer", amount: 450, category: "Transfer", isRecurring: true },

  // ── December ──
  { id: id(), accountId: checkingId, date: d(90), description: "Salary deposit", amount: 4200, category: "Salary", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(95), description: "Freelance payment", amount: 2200, category: "Freelance", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(90), description: "Rent payment", amount: -1800, category: "Housing", isRecurring: true },
  { id: id(), accountId: creditId, date: d(85), description: "Holiday gifts", amount: -520, category: "Shopping", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(92), description: "Grocery run", amount: -280, category: "Food & Dining", isRecurring: false },
  { id: id(), accountId: creditId, date: d(88), description: "Holiday dinner", amount: -185, category: "Food & Dining", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(93), description: "Electric bill", amount: -165, category: "Utilities", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(94), description: "Gas Station", amount: -72, category: "Transport", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(91), description: "Subscriptions", amount: -26, category: "Subscriptions", isRecurring: true },
  { id: id(), accountId: savingsId, date: d(90), description: "Savings transfer", amount: 300, category: "Transfer", isRecurring: true },

  // ── November ──
  { id: id(), accountId: checkingId, date: d(120), description: "Salary deposit", amount: 4200, category: "Salary", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(125), description: "Freelance payment", amount: 1900, category: "Freelance", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(120), description: "Rent payment", amount: -1800, category: "Housing", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(122), description: "Grocery run", amount: -210, category: "Food & Dining", isRecurring: false },
  { id: id(), accountId: creditId, date: d(124), description: "Black Friday", amount: -340, category: "Shopping", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(126), description: "Electric bill", amount: -132, category: "Utilities", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(127), description: "Gas Station", amount: -48, category: "Transport", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(121), description: "Subscriptions", amount: -26, category: "Subscriptions", isRecurring: true },
  { id: id(), accountId: savingsId, date: d(120), description: "Savings transfer", amount: 400, category: "Transfer", isRecurring: true },

  // ── October ──
  { id: id(), accountId: checkingId, date: d(150), description: "Salary deposit", amount: 4200, category: "Salary", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(155), description: "Freelance payment", amount: 1600, category: "Freelance", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(150), description: "Rent payment", amount: -1800, category: "Housing", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(152), description: "Grocery run", amount: -190, category: "Food & Dining", isRecurring: false },
  { id: id(), accountId: creditId, date: d(154), description: "Amazon", amount: -95, category: "Shopping", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(156), description: "Electric bill", amount: -128, category: "Utilities", isRecurring: true },
  { id: id(), accountId: checkingId, date: d(157), description: "Gas Station", amount: -52, category: "Transport", isRecurring: false },
  { id: id(), accountId: checkingId, date: d(151), description: "Subscriptions", amount: -26, category: "Subscriptions", isRecurring: true },
  { id: id(), accountId: savingsId, date: d(150), description: "Savings transfer", amount: 400, category: "Transfer", isRecurring: true },
];

// ── Goals ──
export const seedGoals: Goal[] = [
  {
    id: id(),
    name: "Emergency Fund",
    icon: "shield-check",
    targetAmount: 10000,
    currentAmount: 8200,
    monthlyContribution: 450,
    targetDate: new Date(2026, 4, 1).toISOString(),
    color: "safe",
    createdAt: d(365),
  },
  {
    id: id(),
    name: "Vacation",
    icon: "plane",
    targetAmount: 4000,
    currentAmount: 1500,
    monthlyContribution: 300,
    targetDate: new Date(2026, 10, 1).toISOString(),
    color: "chart-2",
    createdAt: d(120),
  },
  {
    id: id(),
    name: "New Laptop",
    icon: "laptop",
    targetAmount: 2000,
    currentAmount: 600,
    monthlyContribution: 150,
    targetDate: new Date(2027, 0, 1).toISOString(),
    color: "chart-4",
    createdAt: d(90),
  },
];

// ── Alerts ──
export const seedAlerts: Alert[] = [
  {
    id: id(),
    type: "caution",
    title: "Subscription spike incoming",
    description: "3 annual renewals hit next month totaling $480. Consider spreading payments or cancelling unused services.",
    timestamp: d(0),
    actionable: true,
    read: false,
  },
  {
    id: id(),
    type: "risk",
    title: "Dining overspend detected",
    description: "You've spent 140% of your typical dining pattern this month. $920 vs your $650 average.",
    timestamp: d(1),
    actionable: true,
    read: false,
  },
  {
    id: id(),
    type: "safe",
    title: "Emergency fund milestone",
    description: "You've hit 82% of your emergency fund goal. At current pace, you'll reach 100% by May 2026.",
    timestamp: d(3),
    actionable: false,
    read: false,
  },
  {
    id: id(),
    type: "info",
    title: "Weekly summary ready",
    description: "Net cash flow was +$310 this week. Savings rate improved to 19.9%. No anomalies detected.",
    timestamp: d(4),
    actionable: false,
    read: true,
  },
  {
    id: id(),
    type: "safe",
    title: "Recurring charges stable",
    description: "All 12 subscriptions charged normally this cycle. No price changes detected.",
    timestamp: d(5),
    actionable: false,
    read: true,
  },
  {
    id: id(),
    type: "info",
    title: "New feature: Scenario simulator",
    description: "Model 'what if' scenarios like buying a car or switching jobs before you commit.",
    timestamp: d(7),
    actionable: false,
    read: true,
  },
];
