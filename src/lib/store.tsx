"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  Account,
  Transaction,
  Goal,
  Alert,
  Loan,
  MonthlySnapshot,
  CategoryBreakdown,
  Forecast,
  ForecastDay,
  InvestmentHolding,
  PortfolioSummary,
} from "./types";
import { INCOME_CATEGORIES } from "./types";
import type { RecurringTemplate } from "./csv-parser";
import {
  computeHealthScore,
  type HealthScoreBreakdown,
  type HealthScoreFactor,
} from "./compute";
import {
  getCurrency,
  loadCurrencyCode,
  saveCurrencyCode,
  loadSalarySettings,
  saveSalarySettings,
  loadReminderSettings,
  saveReminderSettings,
  loadUserProfile,
  saveUserProfile,
  clearUserProfile,
  loadAiSettings,
  saveAiSettings,
  exportAllPrefs,
  importAllPrefs,
  type CurrencyInfo,
  type SalarySettings,
  type ReminderSettings,
  type UserProfile,
  type AiSettings,
} from "./currency";

// ── Category colors ──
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

// ── Asset class colors ──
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

// ── Store shape ──
interface DataStore {
  accounts: Account[];
  transactions: Transaction[];
  goals: Goal[];
  alerts: Alert[];

  // Currency
  currency: CurrencyInfo;
  setCurrencyCode: (code: string) => void;

  // Salary settings
  salarySettings: SalarySettings;
  updateSalarySettings: (s: SalarySettings) => void;

  // Reminder settings
  reminderSettings: ReminderSettings;
  updateReminderSettings: (r: ReminderSettings) => void;

  // AI settings
  aiSettings: AiSettings;
  updateAiSettings: (s: AiSettings) => void;

  // Actions
  addAccount: (a: Omit<Account, "id" | "createdAt" | "balanceUpdatedAt"> & { id?: string }) => void;
  updateAccount: (id: string, updates: Partial<Account>) => void;
  deleteAccount: (id: string) => void;

  addTransaction: (t: Omit<Transaction, "id">) => void;
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  importTransactions: (txs: Omit<Transaction, "id">[]) => void;
  deleteTransaction: (id: string) => void;

  addGoal: (g: Omit<Goal, "id" | "createdAt">) => void;
  updateGoal: (id: string, updates: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  contributeToGoal: (id: string, amount: number) => void;

  markAlertRead: (id: string) => void;
  deleteAlert: (id: string) => void;

  // Recurring templates
  recurringTemplates: RecurringTemplate[];
  addTemplate: (t: Omit<RecurringTemplate, "id" | "createdAt">) => void;
  updateTemplate: (id: string, updates: Partial<RecurringTemplate>) => void;
  deleteTemplate: (id: string) => void;
  generateFromTemplates: () => void;

  // Investments
  investments: InvestmentHolding[];
  addInvestment: (h: Omit<InvestmentHolding, "id">) => void;
  updateInvestment: (id: string, updates: Partial<InvestmentHolding>) => void;
  deleteInvestment: (id: string) => void;

  // Loans
  loans: Loan[];
  addLoan: (l: Omit<Loan, "id" | "createdAt">) => void;
  updateLoan: (id: string, updates: Partial<Loan>) => void;
  deleteLoan: (id: string) => void;

  // Computed
  totalNetWorth: number;
  liquidBalance: number;
  spendableBalance: number;
  portfolioSummary: PortfolioSummary;
  avgMonthlyExpenses: number;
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

  // Salary awareness (for smart prompts)
  hasLoggedIncomeThisMonth: boolean;
  expectedMonthlyIncome: number;
  salaryDay: number;

  // User profile
  userProfile: UserProfile | null;
  setUserProfile: (p: UserProfile) => void;
  logout: () => void;

  // Budgets
  budgets: Record<string, number>; // category -> monthly limit
  setBudget: (category: string, limit: number) => void;
  removeBudget: (category: string) => void;

  // Full export/import
  exportAllData: () => string;
  importAllData: (json: string) => boolean;
}

// Re-export health score types from compute.ts
export type { HealthScoreFactor, HealthScoreBreakdown };
export { computeHealthScore };

const DataContext = createContext<DataStore | null>(null);

function uid() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const STORAGE_KEY = "cashcurve-data";

interface PersistedData {
  accounts: Account[];
  transactions: Transaction[];
  goals: Goal[];
  alerts: Alert[];
  recurringTemplates?: RecurringTemplate[];
  investments?: InvestmentHolding[];
  loans?: Loan[];
  budgets?: Record<string, number>;
  /** v2 = balances are opening balances (ledger model) */
  version?: number;
}

const DATA_VERSION = 3;

// ── Multi-user session helpers ──

const ONBOARDING_KEY = "cashcurve-onboarding-done";
const PREFS_KEY = "cashcurve-prefs";

function normalizeUserKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, "-");
}

/** Archive current session data under a user-specific key */
export function archiveCurrentData(name: string) {
  if (typeof window === "undefined") return;
  const key = normalizeUserKey(name);
  const data = localStorage.getItem(STORAGE_KEY);
  const prefs = localStorage.getItem(PREFS_KEY);
  if (data) localStorage.setItem(`cashcurve-data-${key}`, data);
  if (prefs) localStorage.setItem(`cashcurve-prefs-${key}`, prefs);
}

/** Check if archived data exists for a given name */
export function hasArchivedData(name: string): boolean {
  if (typeof window === "undefined") return false;
  const key = normalizeUserKey(name);
  return localStorage.getItem(`cashcurve-data-${key}`) !== null;
}

/** Restore archived data into the active session keys */
export function restoreArchivedData(name: string): boolean {
  if (typeof window === "undefined") return false;
  const key = normalizeUserKey(name);
  const data = localStorage.getItem(`cashcurve-data-${key}`);
  const prefs = localStorage.getItem(`cashcurve-prefs-${key}`);
  if (!data) return false;
  localStorage.setItem(STORAGE_KEY, data);
  if (prefs) localStorage.setItem(PREFS_KEY, prefs);
  localStorage.setItem(ONBOARDING_KEY, "true");
  return true;
}

/** Clear all active session data (sign-out) */
export function clearActiveSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(PREFS_KEY);
  localStorage.removeItem(ONBOARDING_KEY);
}

/** List all archived user names (for user picker) */
export function listArchivedUsers(): { name: string; key: string }[] {
  if (typeof window === "undefined") return [];
  const users: { name: string; key: string }[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("cashcurve-prefs-")) {
      const userKey = k.replace("cashcurve-prefs-", "");
      try {
        const prefs = JSON.parse(localStorage.getItem(k) || "{}");
        const profile = prefs.userProfile as { name: string } | undefined;
        users.push({ name: profile?.name || userKey, key: userKey });
      } catch {
        users.push({ name: userKey, key: userKey });
      }
    }
  }
  return users.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Migrate v1→v2: Convert stored balances to opening balances by subtracting
 * the sum of existing transactions.
 * Migrate v2→v3: Balance now means "current balance as entered by user".
 * Add balanceUpdatedAt so only future txns move the balance.
 * Re-add txnSums to restore the balance to what the user originally entered.
 */
function migrateData(data: PersistedData): PersistedData {
  const version = data.version ?? 1;

  // v1 → v2: subtract txns to get opening balance
  if (version < 2) {
    const txnSums = new Map<string, number>();
    for (const t of data.transactions) {
      if (t.accountId) {
        txnSums.set(t.accountId, (txnSums.get(t.accountId) ?? 0) + t.amount);
      }
    }
    data = {
      ...data,
      accounts: data.accounts.map((a) => ({
        ...a,
        balance: a.balance - (txnSums.get(a.id) ?? 0),
      })),
      version: 2,
    };
  }

  // v2 → v3: balance becomes "current balance" again;
  // set balanceUpdatedAt to now so existing txns don't double-count
  if (version < 3) {
    const txnSums = new Map<string, number>();
    for (const t of data.transactions) {
      if (t.accountId) {
        txnSums.set(t.accountId, (txnSums.get(t.accountId) ?? 0) + t.amount);
      }
    }
    const now = new Date().toISOString();
    data = {
      ...data,
      accounts: data.accounts.map((a) => ({
        ...a,
        // Restore displayed balance: opening + txns = current
        balance: a.balance + (txnSums.get(a.id) ?? 0),
        balanceUpdatedAt: (a as unknown as Record<string, unknown>).balanceUpdatedAt as string ?? now,
      })),
      version: DATA_VERSION,
    };
  }

  return data;
}

function loadFromStorage(): PersistedData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Returns true if save succeeded, false if quota exceeded */
function saveToStorage(data: PersistedData): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    // QuotaExceededError — storage full
    return false;
  }
}

// ── Helper: get month key ──
function monthKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key: string) {
  const [y, m] = key.split("-");
  return new Date(Number(y), Number(m) - 1).toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
  });
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [recurringTemplates, setRecurringTemplates] = useState<RecurringTemplate[]>([]);
  const [investments, setInvestments] = useState<InvestmentHolding[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [currencyCode, setCurrencyCodeState] = useState("USD");
  const [salarySettings, setSalarySettingsState] = useState<SalarySettings>({ enabled: false, amount: 0, dayOfMonth: 1 });
  const [reminderSettings, setReminderSettingsState] = useState<ReminderSettings>({ enabled: false, timeLabel: "20:00" });
  const [aiSettings, setAiSettingsState] = useState<AiSettings>({ enabled: false });
  const [userProfile, setUserProfileState] = useState<UserProfile | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [storageFull, setStorageFull] = useState(false);

  const currency = useMemo(() => getCurrency(currencyCode), [currencyCode]);

  const setCurrencyCode = useCallback((code: string) => {
    setCurrencyCodeState(code);
    saveCurrencyCode(code);
  }, []);

  const updateSalarySettings = useCallback((s: SalarySettings) => {
    setSalarySettingsState(s);
    saveSalarySettings(s);
  }, []);

  const updateReminderSettings = useCallback((r: ReminderSettings) => {
    setReminderSettingsState(r);
    saveReminderSettings(r);
  }, []);

  const updateAiSettings = useCallback((s: AiSettings) => {
    setAiSettingsState(s);
    saveAiSettings(s);
  }, []);

  const setUserProfile = useCallback((p: UserProfile) => {
    setUserProfileState(p);
    saveUserProfile(p);
  }, []);

  const logout = useCallback(() => {
    // Archive current user's data before clearing
    if (userProfile?.name) {
      archiveCurrentData(userProfile.name);
    }
    clearActiveSession();
    // Redirect to landing page
    window.location.href = "/";
  }, [userProfile]);

  // Hydrate from localStorage or seed
  useEffect(() => {
    const raw = loadFromStorage();
    const stored = raw ? migrateData(raw) : null;
    if (stored && stored.transactions.length > 0) {
      setAccounts(stored.accounts);
      setTransactions(stored.transactions);
      setGoals(stored.goals);
      setAlerts(stored.alerts);
      setRecurringTemplates(stored.recurringTemplates || []);
      setInvestments(stored.investments || []);
      setLoans(stored.loans || []);
      setBudgets(stored.budgets || {});
    } else {
      // Fresh start: empty data for new users
      setAccounts([]);
      setTransactions([]);
      setGoals([]);
      setAlerts([]);
    }
    setCurrencyCodeState(loadCurrencyCode());
    setSalarySettingsState(loadSalarySettings());
    setReminderSettingsState(loadReminderSettings());
    setAiSettingsState(loadAiSettings());
    setUserProfileState(loadUserProfile());
    setHydrated(true);
  }, []);

  // Persist on change
  useEffect(() => {
    if (!hydrated) return;
    const ok = saveToStorage({ accounts, transactions, goals, alerts, recurringTemplates, investments, loans, budgets, version: DATA_VERSION });
    setStorageFull(!ok);
  }, [accounts, transactions, goals, alerts, recurringTemplates, investments, loans, budgets, hydrated]);

  // Listen for cross-tab storage changes
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const data: PersistedData = JSON.parse(e.newValue);
        const migrated = migrateData(data);
        setAccounts(migrated.accounts);
        setTransactions(migrated.transactions);
        setGoals(migrated.goals);
        setAlerts(migrated.alerts);
        setRecurringTemplates(migrated.recurringTemplates || []);
        setInvestments(migrated.investments || []);
        setLoans(migrated.loans || []);
        setBudgets(migrated.budgets || {});
      } catch { /* ignore corrupt cross-tab data */ }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // ── Account actions ──
  const addAccount = useCallback(
    (a: Omit<Account, "id" | "createdAt" | "balanceUpdatedAt"> & { id?: string }) => {
      const now = new Date().toISOString();
      setAccounts((prev) => [
        ...prev,
        { ...a, id: a.id ?? uid(), balanceUpdatedAt: now, createdAt: now },
      ]);
    },
    []
  );
  const updateAccount = useCallback(
    (id: string, updates: Partial<Account>) => {
      setAccounts((prev) =>
        prev.map((a) => (a.id === id ? { ...a, ...updates } : a))
      );
    },
    []
  );
  const deleteAccount = useCallback((id: string) => {
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    setTransactions((prev) => prev.filter((t) => t.accountId !== id));
    // Clean up recurring templates referencing this account
    setRecurringTemplates((prev) => prev.filter((t) => t.accountId !== id));
  }, []);

  // ── Transaction actions (pure CRUD — balances are computed, never mutated) ──
  const addTransaction = useCallback(
    (t: Omit<Transaction, "id">) => {
      setTransactions((prev) => [{ ...t, id: uid() }, ...prev]);
    },
    []
  );
  const importTransactions = useCallback(
    (txs: Omit<Transaction, "id">[]) => {
      const withIds = txs.map((t) => ({ ...t, id: uid() }));
      setTransactions((prev) => [...withIds, ...prev]);
    },
    []
  );
  const updateTransaction = useCallback(
    (id: string, updates: Partial<Transaction>) => {
      setTransactions((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
      );
    },
    []
  );
  const deleteTransaction = useCallback((id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // ── Goal actions ──
  const addGoal = useCallback(
    (g: Omit<Goal, "id" | "createdAt">) => {
      setGoals((prev) => [
        ...prev,
        { ...g, id: uid(), createdAt: new Date().toISOString() },
      ]);
    },
    []
  );
  const updateGoal = useCallback(
    (id: string, updates: Partial<Goal>) => {
      setGoals((prev) =>
        prev.map((g) => (g.id === id ? { ...g, ...updates } : g))
      );
    },
    []
  );
  const deleteGoal = useCallback((id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
  }, []);
  const contributeToGoal = useCallback((id: string, amount: number) => {
    setGoals((prev) =>
      prev.map((g) =>
        g.id === id
          ? { ...g, currentAmount: Math.min(g.currentAmount + amount, g.targetAmount) }
          : g
      )
    );
  }, []);

  // ── Recurring template actions ──
  const addTemplate = useCallback(
    (t: Omit<RecurringTemplate, "id" | "createdAt">) => {
      setRecurringTemplates((prev) => [
        ...prev,
        { ...t, id: uid(), createdAt: new Date().toISOString() },
      ]);
    },
    []
  );
  const updateTemplate = useCallback(
    (id: string, updates: Partial<RecurringTemplate>) => {
      setRecurringTemplates((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
      );
    },
    []
  );
  const deleteTemplate = useCallback((id: string) => {
    setRecurringTemplates((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const generateFromTemplates = useCallback(() => {
    const now = new Date();
    const thisMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthKey = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, "0")}`;

    const activeTemplates = recurringTemplates.filter((t) => t.isActive);
    const existingThisMonth = transactions.filter(
      (t) => t.isRecurring && monthKey(t.date) === thisMonthKey
    );
    const existingPrevMonth = transactions.filter(
      (t) => t.isRecurring && monthKey(t.date) === prevMonthKey
    );
    const INCOME_CATS = new Set(["Salary", "Freelance", "Dividends", "Interest", "Rental Income", "Other Income"]);
    const newTxs: Omit<Transaction, "id">[] = [];
    const today = now.getDate();
    for (const tmpl of activeTemplates) {
      const day = Math.min(tmpl.dayOfMonth, 28);
      const isIncome = INCOME_CATS.has(tmpl.category);

      if (day <= today) {
        // Day has passed this month — generate for current month
        const alreadyExists = existingThisMonth.some(
          (e) =>
            e.description === tmpl.description &&
            Math.abs(e.amount) === Math.abs(tmpl.amount)
        );
        if (!alreadyExists) {
          const txDate = new Date(now.getFullYear(), now.getMonth(), day);
          newTxs.push({
            accountId: tmpl.accountId,
            date: txDate.toISOString(),
            description: tmpl.description,
            amount: isIncome ? Math.abs(tmpl.amount) : -Math.abs(tmpl.amount),
            category: tmpl.category,
            isRecurring: true,
          });
        }
      } else {
        // Day hasn't arrived this month — generate for previous month
        const alreadyExists = existingPrevMonth.some(
          (e) =>
            e.description === tmpl.description &&
            Math.abs(e.amount) === Math.abs(tmpl.amount)
        );
        if (!alreadyExists) {
          const txDate = new Date(prevMonth.getFullYear(), prevMonth.getMonth(), day);
          newTxs.push({
            accountId: tmpl.accountId,
            date: txDate.toISOString(),
            description: tmpl.description,
            amount: isIncome ? Math.abs(tmpl.amount) : -Math.abs(tmpl.amount),
            category: tmpl.category,
            isRecurring: true,
          });
        }
      }
    }
    if (newTxs.length > 0) {
      importTransactions(newTxs);
    }
  }, [recurringTemplates, transactions, importTransactions]);

  // Auto-generate recurring transactions on load (and after onboarding adds templates)
  const autoGenRan = useRef(false);
  useEffect(() => {
    if (!hydrated) return;
    if (!recurringTemplates.some((t) => t.isActive)) return; // nothing to generate yet
    if (autoGenRan.current) return;
    autoGenRan.current = true;
    generateFromTemplates();
  }, [hydrated, recurringTemplates, generateFromTemplates]);

  // ── Investment actions ──
  const addInvestment = useCallback(
    (h: Omit<InvestmentHolding, "id">) => {
      setInvestments((prev) => [...prev, { ...h, id: uid() }]);
    },
    []
  );
  const updateInvestment = useCallback(
    (id: string, updates: Partial<InvestmentHolding>) => {
      setInvestments((prev) =>
        prev.map((h) => (h.id === id ? { ...h, ...updates } : h))
      );
    },
    []
  );
  const deleteInvestment = useCallback((id: string) => {
    setInvestments((prev) => prev.filter((h) => h.id !== id));
  }, []);

  // ── Loan actions ──
  const addLoan = useCallback(
    (l: Omit<Loan, "id" | "createdAt">) => {
      const loanId = uid();
      // Auto-create a linked loan-type account if one isn't already provided
      let acctId = l.accountId;
      if (!acctId) {
        acctId = uid();
        setAccounts((prev) => [
          ...prev,
          {
            id: acctId,
            name: l.name,
            institution: "—",
            type: "loan" as const,
            balance: -Math.abs(l.outstandingBalance),
            balanceUpdatedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          },
        ]);
      }
      setLoans((prev) => [
        ...prev,
        { ...l, id: loanId, accountId: acctId, createdAt: new Date().toISOString() },
      ]);
    },
    []
  );
  const updateLoan = useCallback(
    (id: string, updates: Partial<Loan>) => {
      setLoans((prev) => {
        const updated = prev.map((l) => (l.id === id ? { ...l, ...updates } : l));
        // Sync the linked loan account balance when outstanding changes
        if (updates.outstandingBalance !== undefined) {
          const loan = updated.find((l) => l.id === id);
          if (loan?.accountId) {
            setAccounts((accts) =>
              accts.map((a) =>
                a.id === loan.accountId && a.type === "loan"
                  ? { ...a, balance: -Math.abs(updates.outstandingBalance!), balanceUpdatedAt: new Date().toISOString(), name: updates.name ?? a.name }
                  : a
              )
            );
          }
        }
        return updated;
      });
    },
    []
  );
  const deleteLoan = useCallback((id: string) => {
    setLoans((prev) => {
      const loan = prev.find((l) => l.id === id);
      // Also remove the linked loan account
      if (loan?.accountId) {
        setAccounts((accts) => accts.filter((a) => !(a.id === loan.accountId && a.type === "loan")));
        setTransactions((txs) => txs.filter((t) => t.accountId !== loan.accountId));
        setRecurringTemplates((tpls) => tpls.filter((t) => t.accountId !== loan.accountId));
      }
      return prev.filter((l) => l.id !== id);
    });
  }, []);

  // ── Budget actions ──
  const setBudget = useCallback((category: string, limit: number) => {
    setBudgets((prev) => ({ ...prev, [category]: limit }));
  }, []);
  const removeBudget = useCallback((category: string) => {
    setBudgets((prev) => {
      const next = { ...prev };
      delete next[category];
      return next;
    });
  }, []);

  // ── Full data export/import ──
  const exportAllData = useCallback(() => {
    const dataPayload = {
      accounts,
      transactions,
      goals,
      alerts,
      recurringTemplates,
      investments,
      loans,
      budgets,
    };
    const prefsPayload = exportAllPrefs();
    return JSON.stringify({ version: 1, data: dataPayload, prefs: prefsPayload, exportedAt: new Date().toISOString() }, null, 2);
  }, [accounts, transactions, goals, alerts, recurringTemplates, investments, loans, budgets]);

  const importAllData = useCallback((json: string): boolean => {
    try {
      const parsed = JSON.parse(json);
      if (!parsed.data || !parsed.prefs) return false;
      const d = parsed.data;
      if (!Array.isArray(d.accounts) || !Array.isArray(d.transactions)) return false;
      // Validate each account has required fields
      const validAccounts = (d.accounts as unknown[]).filter(
        (a): a is Account =>
          typeof a === "object" && a !== null &&
          typeof (a as Record<string, unknown>).id === "string" &&
          typeof (a as Record<string, unknown>).name === "string" &&
          typeof (a as Record<string, unknown>).balance === "number"
      );
      // Validate each transaction has required fields
      const validTransactions = (d.transactions as unknown[]).filter(
        (t): t is Transaction =>
          typeof t === "object" && t !== null &&
          typeof (t as Record<string, unknown>).id === "string" &&
          typeof (t as Record<string, unknown>).amount === "number" &&
          typeof (t as Record<string, unknown>).date === "string"
      );
      if (validAccounts.length === 0 && d.accounts.length > 0) return false;
      setAccounts(validAccounts);
      setTransactions(validTransactions);
      setGoals(Array.isArray(d.goals) ? d.goals : []);
      setAlerts(Array.isArray(d.alerts) ? d.alerts : []);
      setRecurringTemplates(Array.isArray(d.recurringTemplates) ? d.recurringTemplates : []);
      setInvestments(Array.isArray(d.investments) ? d.investments : []);
      setBudgets(typeof d.budgets === "object" && d.budgets !== null ? d.budgets : {});
      // Restore all prefs
      importAllPrefs(parsed.prefs);
      setCurrencyCodeState(parsed.prefs.currencyCode || "USD");
      setSalarySettingsState(parsed.prefs.salary || { enabled: false, amount: 0, dayOfMonth: 1 });
      setReminderSettingsState(parsed.prefs.reminder || { enabled: false, timeLabel: "20:00" });
      setUserProfileState(parsed.prefs.userProfile || null);
      return true;
    } catch {
      return false;
    }
  }, []);

  // ── Alert actions ──
  const markAlertRead = useCallback((id: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, read: true } : a))
    );
  }, []);

  const deleteAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  // ── Computed values ──
  const computed = useMemo(() => {
    const now = new Date();
    const thisMonthKey = monthKey(now.toISOString());
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthKey = monthKey(lastMonth.toISOString());
    const daysInCurrentMonth = now.getDate();

    // ── Derive account balances ──
    // Only sum transactions AFTER balanceUpdatedAt — the stored balance
    // represents the user's current balance at that point in time.
    const txnSumAfterBalance = new Map<string, number>();
    for (const t of transactions) {
      if (!t.accountId) continue;
      const acct = accounts.find((a) => a.id === t.accountId);
      if (!acct) continue;
      const cutoff = acct.balanceUpdatedAt || acct.createdAt;
      if (t.date > cutoff) {
        txnSumAfterBalance.set(
          t.accountId,
          (txnSumAfterBalance.get(t.accountId) ?? 0) + t.amount
        );
      }
    }
    const computedAccounts: Account[] = accounts.map((a) => ({
      ...a,
      balance: a.balance + (txnSumAfterBalance.get(a.id) ?? 0),
    }));

    // Filter out transfers for income/expense calculations
    const financialTx = transactions.filter(
      (t) => t.category !== "Transfer"
    );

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
      lastMonthDays > 0
        ? Math.round(lastMonthExpenses / lastMonthDays)
        : 0;

    const totalNetWorth = computedAccounts.reduce((s, a) => s + a.balance, 0)
      + investments.reduce((s, h) => s + h.currentPrice * h.units, 0);

    // Liquid balance = spendable accounts only (exclude loan accounts)
    const liquidBalance = computedAccounts
      .filter((a) => a.type !== "loan")
      .reduce((s, a) => s + a.balance, 0);

    // Spendable balance = salary (checking) account, fallback to savings
    const spendableAccount =
      computedAccounts.find((a) => a.type === "checking") ??
      computedAccounts.find((a) => a.type === "savings");
    const spendableBalance = spendableAccount?.balance ?? liquidBalance;

    // Count distinct months with expense data for accurate averaging
    const expenseMonths = new Set(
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
    const incomeMonths = new Set(
      financialTx.filter((t) => t.amount > 0).map((t) => monthKey(t.date))
    ).size || 1;
    const avgMonthlyIncome =
      financialTx.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0) / incomeMonths;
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
      budgets,
      categorySpending: catSpendingMap,
      investmentValue: investments.reduce((s, h) => s + h.currentPrice * h.units, 0),
      liquidBalance,
    });
    const financialScore = healthBreakdown.total;

    // Monthly snapshots — compute for all months with data (min 6)
    const monthlySnapshots: MonthlySnapshot[] = [];
    const earliestTx = financialTx.length > 0
      ? financialTx.reduce((earliest, t) => t.date < earliest ? t.date : earliest, financialTx[0].date)
      : null;
    const snapshotMonths = earliestTx
      ? Math.max(
          6,
          (now.getFullYear() - new Date(earliestTx).getFullYear()) * 12 +
            now.getMonth() - new Date(earliestTx).getMonth() + 1
        )
      : 6;
    for (let i = snapshotMonths - 1; i >= 0; i--) {
      const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = monthKey(m.toISOString());
      const mTx = financialTx.filter((t) => monthKey(t.date) === key);
      const inc = mTx
        .filter((t) => t.amount > 0)
        .reduce((s, t) => s + t.amount, 0);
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

    // Category breakdown (current month expenses)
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
        pct: currentMonthExpenses > 0 ? Math.round((value / currentMonthExpenses) * 100) : 0,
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

    // Upcoming bills - estimate from recurring expenses
    const upcomingBills7Days = Math.round(recurringTotal * 0.25);

    // ── Portfolio Summary ──
    const totalInvested = investments.reduce((s, h) => s + h.buyPrice * h.units, 0);
    const totalCurrentValue = investments.reduce((s, h) => s + h.currentPrice * h.units, 0);
    const totalGainLoss = totalCurrentValue - totalInvested;
    const totalGainLossPct = totalInvested > 0 ? (totalGainLoss / totalInvested) * 100 : 0;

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
        pct: totalCurrentValue > 0 ? Math.round((value / totalCurrentValue) * 100) : 0,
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
    const BUFFER_THRESHOLD = avgMonthlyExpenses * 0.25; // 25% of monthly expenses as "safe" buffer

    // Build map of recurring events by day-of-month
    // Also track which template days already have auto-generated txns this month
    const autoGenDays = new Set(
      transactions
        .filter((t) => t.isRecurring && monthKey(t.date) === thisMonthKey)
        .map((t) => new Date(t.date).getDate())
    );
    const recurringByDay = new Map<number, { description: string; amount: number }[]>();
    for (const tmpl of recurringTemplates.filter((t) => t.isActive)) {
      const day = Math.min(tmpl.dayOfMonth, 28);
      const list = recurringByDay.get(day) || [];
      list.push({ description: tmpl.description, amount: -Math.abs(tmpl.amount) });
      recurringByDay.set(day, list);
    }

    // Salary: prefer user-set salary settings, fall back to auto-detection
    let salaryDay: number;
    let expectedMonthlyIncome: number;

    if (salarySettings.enabled && salarySettings.amount > 0) {
      salaryDay = salarySettings.dayOfMonth;
      expectedMonthlyIncome = salarySettings.amount;
    } else {
      // Auto-detect salary day from salary transactions (most common day)
      const salaryDays = financialTx
        .filter((t) => t.amount > 0 && t.category === "Salary")
        .map((t) => new Date(t.date).getDate());
      salaryDay = salaryDays.length > 0
        ? (() => {
            const freq = new Map<number, number>();
            salaryDays.forEach((d) => freq.set(d, (freq.get(d) || 0) + 1));
            let maxDay = 1, maxCount = 0;
            freq.forEach((count, day) => { if (count > maxCount) { maxCount = count; maxDay = day; } });
            return maxDay;
          })()
        : 1;
      // Average monthly income from actual data span
      expectedMonthlyIncome = financialTx.length > 0
        ? financialTx.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0) / incomeMonths
        : 0;
    }

    // Check if user already logged actual salary this month (only Salary category, not dividends/interest)
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const thisMonthSalaryTx = financialTx.filter((t) => {
      if (t.amount <= 0 || t.category !== "Salary") return false;
      const d = new Date(t.date);
      return d >= thisMonthStart && d <= thisMonthEnd;
    });
    const actualSalaryThisMonth = thisMonthSalaryTx.reduce((s, t) => s + t.amount, 0);
    const hasLoggedIncomeThisMonth = thisMonthSalaryTx.length > 0;
    // If actual salary was logged, use it for current month; otherwise use expected
    const currentMonthIncomeToUse = hasLoggedIncomeThisMonth ? actualSalaryThisMonth : expectedMonthlyIncome;

    // Recurring investment monthly outflows
    const monthlyInvestmentOutflow = investments
      .filter((h) => h.monthlyContribution && h.monthlyContribution > 0)
      .reduce((s, h) => s + (h.monthlyContribution ?? 0), 0);

    // Daily discretionary = (avgMonthlyExpenses - sum of recurring expenses) / 30
    const totalRecurringMonthly = recurringTemplates
      .filter((t) => t.isActive)
      .reduce((s, t) => s + Math.abs(t.amount), 0);
    const dailyDiscretionary = Math.max((avgMonthlyExpenses - totalRecurringMonthly) / 30, 0);

    const forecastDays: ForecastDay[] = [];
    let runningBalance = spendableBalance;
    let lowest = { balance: spendableBalance, index: 0 };
    const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    for (let i = 0; i < FORECAST_DAYS; i++) {
      const d = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() + i);
      const dom = d.getDate();
      const events: string[] = [];

      // Salary: smart logic
      const isSameMonth = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      let creditSalary = false;
      if (dom === salaryDay) {
        if (isSameMonth) {
          // Credit salary if not yet logged — even if salary day has passed
          if (!hasLoggedIncomeThisMonth) {
            creditSalary = true;
          }
        } else {
          // Future month → credit expected income
          creditSalary = expectedMonthlyIncome > 0;
        }
      }

      if (creditSalary) {
        const incomeAmount = isSameMonth ? currentMonthIncomeToUse : expectedMonthlyIncome;
        runningBalance += incomeAmount;
        events.push("Salary");
      }

      // Recurring bills on this day-of-month
      // Skip for current month days that already have auto-generated transactions
      const bills = recurringByDay.get(dom);
      if (bills && !(isSameMonth && autoGenDays.has(dom))) {
        for (const bill of bills) {
          runningBalance += bill.amount; // negative
          events.push(bill.description);
        }
      }

      // Recurring investments (SIPs) — deducted on 1st of month
      if (dom === 1 && monthlyInvestmentOutflow > 0) {
        runningBalance -= monthlyInvestmentOutflow;
        events.push("Investments (SIP)");
      }

      // Daily discretionary spending (skip day 0 = today already counted)
      if (i > 0) {
        runningBalance -= dailyDiscretionary;
      }

      const dayEntry: ForecastDay = {
        date: d.toISOString().split("T")[0],
        dayLabel: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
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

    // Mark the low point
    if (forecastDays.length > 0) {
      forecastDays[lowest.index].isLowPoint = true;
    }

    // Find safe-until date (first day balance drops below buffer threshold)
    const firstRiskDay = forecastDays.find((d) => d.balance < BUFFER_THRESHOLD);
    const safeUntilDate = firstRiskDay?.date ?? null;
    const safeUntilLabel = firstRiskDay?.dayLabel ?? "30+ days";
    const daysUntilRisk = firstRiskDay
      ? Math.max(0, Math.round((new Date(firstRiskDay.date).getTime() - todayDate.getTime()) / 86400000))
      : 31;

    // Find risk window (contiguous days below buffer)
    let riskWindow: { start: string; end: string } | null = null;
    let riskWindowLabel = "None";
    const riskDays = forecastDays.filter((d) => d.balance < BUFFER_THRESHOLD);
    if (riskDays.length > 0) {
      riskWindow = { start: riskDays[0].date, end: riskDays[riskDays.length - 1].date };
      riskWindowLabel = riskDays.length === 1
        ? riskDays[0].dayLabel
        : `${riskDays[0].dayLabel} – ${riskDays[riskDays.length - 1].dayLabel}`;
    }

    // End of current month balance
    const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysLeftInMonth = lastDayOfMonth - now.getDate();
    const endOfMonthEntry = forecastDays[Math.min(daysLeftInMonth, FORECAST_DAYS - 1)];
    const endOfMonthBalance = endOfMonthEntry?.balance ?? spendableBalance;

    // Buffer status
    const bufferStatus: "healthy" | "tight" | "risky" =
      lowest.balance >= BUFFER_THRESHOLD * 2 ? "healthy"
      : lowest.balance >= BUFFER_THRESHOLD ? "tight"
      : "risky";

    const forecast: Forecast = {
      days: forecastDays,
      safeUntilDate,
      safeUntilLabel,
      daysUntilRisk,
      lowestBalance: Math.round(lowest.balance),
      lowestDate: forecastDays[lowest.index]?.date ?? todayDate.toISOString().split("T")[0],
      lowestDateLabel: forecastDays[lowest.index]?.dayLabel ?? "Today",
      endOfMonthBalance: Math.round(endOfMonthBalance),
      riskWindow,
      riskWindowLabel,
      bufferStatus,
    };

    return {
      totalNetWorth,
      liquidBalance,
      spendableBalance,
      portfolioSummary,
      avgMonthlyExpenses,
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
      computedAccounts,
    };
  }, [accounts, transactions, alerts, recurringTemplates, investments, salarySettings, budgets]);

  const store: DataStore = {
    accounts: computed.computedAccounts,
    transactions,
    goals,
    alerts,
    currency,
    setCurrencyCode,
    salarySettings,
    updateSalarySettings,
    reminderSettings,
    updateReminderSettings,
    aiSettings,
    updateAiSettings,
    addAccount,
    updateAccount,
    deleteAccount,
    addTransaction,
    updateTransaction,
    importTransactions,
    deleteTransaction,
    addGoal,
    updateGoal,
    deleteGoal,
    contributeToGoal,
    markAlertRead,
    deleteAlert,
    recurringTemplates,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    generateFromTemplates,
    investments,
    addInvestment,
    updateInvestment,
    deleteInvestment,
    loans,
    addLoan,
    updateLoan,
    deleteLoan,
    userProfile,
    setUserProfile,
    logout,
    budgets,
    setBudget,
    removeBudget,
    exportAllData,
    importAllData,
    ...computed,
  };

  if (!hydrated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="space-y-4 w-full max-w-md px-6">
          <div className="h-8 w-48 rounded-lg bg-muted animate-pulse" />
          <div className="h-32 rounded-xl bg-muted animate-pulse" />
          <div className="grid grid-cols-2 gap-4">
            <div className="h-24 rounded-xl bg-muted animate-pulse" />
            <div className="h-24 rounded-xl bg-muted animate-pulse" />
          </div>
          <div className="h-48 rounded-xl bg-muted animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <DataContext.Provider value={store}>
      {storageFull && (
        <div className="fixed top-0 inset-x-0 z-[100] bg-risk text-white text-center text-sm py-2 px-4">
          ⚠ Storage is full — your latest changes may not be saved. Please export your data to avoid losing anything.
        </div>
      )}
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}
