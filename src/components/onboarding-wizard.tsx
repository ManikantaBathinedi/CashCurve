"use client";

import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useData, hasArchivedData, restoreArchivedData, listArchivedUsers } from "@/lib/store";
import { useTour } from "@/lib/tour";
import { CURRENCIES } from "@/lib/currency";
import type { TransactionCategory, LoanType } from "@/lib/types";
import { LOAN_TYPES } from "@/lib/types";
import {
  Wallet,
  ArrowRight,
  ArrowLeft,
  Check,
  Plus,
  Trash2,
  Sparkles,
  Landmark,
  PiggyBank,
  CreditCard,
  Banknote,
  TrendingUp,
  HandCoins,
  Search,
  RotateCcw,
  User,
  UserPlus,
} from "lucide-react";

// ── Types ──

interface SetupAccount {
  name: string;
  institution: string;
  type: "checking" | "savings" | "credit" | "investment" | "cash";
  balance: string; // string for form input
  billingDay: string;
  paymentDueDay: string;
}

interface SetupLoan {
  name: string;
  loanType: LoanType;
  principalAmount: string;
  outstandingBalance: string;
  emiAmount: string;
  emiDay: number;
  interestRate: string;
  tenureYears: string;
  startMonth: number;
  startYear: number;
}

interface RecurringItem {
  description: string;
  amount: string;
  category: TransactionCategory;
  dayOfMonth: number;
  accountId?: string; // optional — which account to deduct from
}

const ACCOUNT_TYPE_OPTIONS = [
  { value: "checking" as const, label: "Salary Account", icon: Landmark, description: "Account where your salary is deposited" },
  { value: "savings" as const, label: "Savings", icon: PiggyBank, description: "Money you're setting aside" },
  { value: "credit" as const, label: "Credit Card", icon: CreditCard, description: "Enter current balance owed" },
  { value: "cash" as const, label: "Cash", icon: Banknote, description: "Physical cash on hand" },
  { value: "investment" as const, label: "Investment", icon: TrendingUp, description: "Brokerage or retirement" },
];

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
] as const;

const SUGGESTED_EXPENSES: { desc: string; cat: TransactionCategory; day: number }[] = [
  { desc: "Rent / Mortgage", cat: "Housing", day: 1 },
  { desc: "Electricity", cat: "Utilities", day: 10 },
  { desc: "Internet", cat: "Utilities", day: 10 },
  { desc: "Phone Bill", cat: "Utilities", day: 10 },
  { desc: "Credit Card Bill", cat: "EMI / Loan", day: 5 },
  { desc: "Streaming (Netflix, etc.)", cat: "Subscriptions", day: 10 },
  { desc: "Groceries (weekly avg)", cat: "Food & Dining", day: 10 },
  { desc: "Gym / Fitness", cat: "Healthcare", day: 10 },
  { desc: "Insurance", cat: "Insurance", day: 10 },
  { desc: "Medicines", cat: "Medicines", day: 15 },
  { desc: "Fuel", cat: "Fuel", day: 10 },
  { desc: "Transportation / Gas", cat: "Transport", day: 10 },
];

const ONBOARDING_KEY = "cashcurve-onboarding-done";

export function isOnboardingDone(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(ONBOARDING_KEY) === "true";
}

function markOnboardingDone() {
  localStorage.setItem(ONBOARDING_KEY, "true");
}

// ── Main Component ──

export function OnboardingWizard() {
  const {
    accounts,
    addAccount,
    addTemplate,
    setCurrencyCode,
    currency,
    updateSalarySettings,
    addTransaction,
    addLoan,
    setUserProfile,
  } = useData();

  const { startTour } = useTour();

  const [show, setShow] = useState(() => !isOnboardingDone() && accounts.length === 0);
  const [step, setStep] = useState(0);

  // User picker: show when archived users exist
  const [archivedUsers] = useState(() => listArchivedUsers());
  const [showPicker, setShowPicker] = useState(() => archivedUsers.length > 0);

  // Step 0: Name + Currency
  const [userName, setUserName] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState("USD");
  const [currencySearch, setCurrencySearch] = useState("");
  const [foundArchive, setFoundArchive] = useState(false);
  const nameCheckRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Check for archived data when user types their name
  const handleNameChange = useCallback((value: string) => {
    setUserName(value);
    setFoundArchive(false);
    if (nameCheckRef.current) clearTimeout(nameCheckRef.current);
    if (value.trim().length >= 2) {
      nameCheckRef.current = setTimeout(() => {
        setFoundArchive(hasArchivedData(value));
      }, 400);
    }
  }, []);

  // Restore archived user data and reload
  const handleRestore = useCallback(() => {
    if (!userName.trim()) return;
    const restored = restoreArchivedData(userName);
    if (restored) {
      window.location.reload();
    }
  }, [userName]);

  // Pick an archived user from the user picker
  const handlePickUser = useCallback((name: string) => {
    const restored = restoreArchivedData(name);
    if (restored) {
      window.location.reload();
    }
  }, []);

  // Step 2: Accounts
  const [setupAccounts, setSetupAccounts] = useState<SetupAccount[]>([
    { name: "", institution: "", type: "checking", balance: "", billingDay: "", paymentDueDay: "" },
  ]);

  // Step 3: Income
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [incomeDescription, setIncomeDescription] = useState("Salary");
  const [salaryDay, setSalaryDay] = useState(1);

  // Step 4: Expenses
  const [selectedSuggestions, setSelectedSuggestions] = useState<Set<number>>(new Set());
  const [customBills, setCustomBills] = useState<{ desc: string; amount: string; day: number }[]>([]);
  const [, setRenderTick] = useState(0);

  // Step 5: Loans (dedicated)
  const now = new Date();
  const [setupLoans, setSetupLoans] = useState<SetupLoan[]>([]);

  const totalSteps = 6;

  // ── Handlers ──

  const addSetupAccount = useCallback(() => {
    setSetupAccounts((prev) => [
      ...prev,
      { name: "", institution: "", type: "checking", balance: "", billingDay: "", paymentDueDay: "" },
    ]);
  }, []);

  const removeSetupAccount = useCallback((idx: number) => {
    setSetupAccounts((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const updateSetupAccount = useCallback(
    (idx: number, field: keyof SetupAccount, value: string) => {
      setSetupAccounts((prev) =>
        prev.map((a, i) => (i === idx ? { ...a, [field]: value } : a))
      );
    },
    []
  );

  const toggleSuggestion = useCallback((idx: number) => {
    setSelectedSuggestions((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  }, []);

  // Derive expenses from selected suggestions (avoids StrictMode double-add)
  const expenseAmounts = useRef<Record<string, string>>({});
  const expenseDays = useRef<Record<string, number>>({});
  const expenseAccountIds = useRef<Record<string, string>>({});

  // Loan setup helpers
  const addSetupLoan = useCallback(() => {
    setSetupLoans((prev) => [
      ...prev,
      {
        name: "",
        loanType: "Personal",
        principalAmount: "",
        outstandingBalance: "",
        emiAmount: "",
        emiDay: 5,
        interestRate: "",
        tenureYears: "",
        startMonth: now.getMonth(),
        startYear: now.getFullYear(),
      },
    ]);
  }, [now]);

  const removeSetupLoan = useCallback((idx: number) => {
    setSetupLoans((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const updateSetupLoan = useCallback(
    (idx: number, field: keyof SetupLoan, value: string | number) => {
      setSetupLoans((prev) =>
        prev.map((l, i) => (i === idx ? { ...l, [field]: value } : l))
      );
    },
    []
  );

  const expenses: RecurringItem[] = Array.from(selectedSuggestions).map((idx) => ({
    description: SUGGESTED_EXPENSES[idx].desc,
    amount: expenseAmounts.current[SUGGESTED_EXPENSES[idx].desc] ?? "",
    category: SUGGESTED_EXPENSES[idx].cat,
    dayOfMonth: expenseDays.current[SUGGESTED_EXPENSES[idx].desc] ?? SUGGESTED_EXPENSES[idx].day,
    accountId: expenseAccountIds.current[SUGGESTED_EXPENSES[idx].desc],
  }));

  const updateExpenseAmount = useCallback((desc: string, amount: string) => {
    expenseAmounts.current[desc] = amount;
    setRenderTick((t) => t + 1);
  }, []);

  const updateExpenseDay = useCallback((desc: string, day: number) => {
    expenseDays.current[desc] = Math.min(Math.max(day, 1), 28);
    setRenderTick((t) => t + 1);
  }, []);

  const updateExpenseAccountId = useCallback((desc: string, accountId: string) => {
    expenseAccountIds.current[desc] = accountId;
    setRenderTick((t) => t + 1);
  }, []);

  const addCustomBill = useCallback(() => {
    setCustomBills((prev) => [...prev, { desc: "", amount: "", day: 10 }]);
  }, []);

  const removeCustomBill = useCallback((idx: number) => {
    setCustomBills((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const updateCustomBill = useCallback((idx: number, field: "desc" | "amount" | "day", value: string | number) => {
    setCustomBills((prev) => prev.map((b, i) => i === idx ? { ...b, [field]: value } : b));
  }, []);

  const canProceed = (): boolean => {
    switch (step) {
      case 0:
        return true; // intro — always proceed
      case 1:
        return userName.trim().length > 0 && !foundArchive; // name required + must be unique
      case 2:
        return setupAccounts.some(
          (a) => a.name.trim() && a.balance.trim() && !isNaN(parseFloat(a.balance))
        );
      case 3:
        return true; // income is optional
      case 4:
        return true; // expenses are optional
      case 5:
        return true; // loans are optional
      default:
        return false;
    }
  };

  const handleFinish = useCallback(() => {
    // 1. Set currency
    setCurrencyCode(selectedCurrency);

    // 2. Create accounts with pre-generated IDs so templates can reference them
    const validAccounts = setupAccounts.filter(
      (a) => a.name.trim() && a.balance.trim() && !isNaN(parseFloat(a.balance))
    );

    const accountIds: string[] = [];
    const accountIdByName: Record<string, string> = {};
    for (const a of validAccounts) {
      const bal = parseFloat(a.balance);
      const id = crypto.randomUUID();
      accountIds.push(id);
      accountIdByName[a.name.trim()] = id;
      addAccount({
        id,
        name: a.name.trim(),
        institution: a.institution.trim() || "—",
        type: a.type,
        balance: a.type === "credit" ? -Math.abs(bal) : Math.abs(bal),
        ...(a.type === "credit" && a.billingDay ? { billingDay: parseInt(a.billingDay) || undefined } : {}),
        ...(a.type === "credit" && a.paymentDueDay ? { paymentDueDay: parseInt(a.paymentDueDay) || undefined } : {}),
      });
    }

    const primaryAccountId = accountIds[0] ?? "";

    // 2b. Create loans from dedicated loans step
    for (const sl of setupLoans) {
      if (!sl.name.trim() || !(parseFloat(sl.outstandingBalance) > 0)) continue;
      addLoan({
        name: sl.name.trim(),
        type: sl.loanType,
        principalAmount: parseFloat(sl.principalAmount) || parseFloat(sl.outstandingBalance),
        outstandingBalance: parseFloat(sl.outstandingBalance),
        interestRate: parseFloat(sl.interestRate) || 0,
        emiAmount: parseFloat(sl.emiAmount) || 0,
        emiDay: sl.emiDay,
        tenureYears: parseFloat(sl.tenureYears) || 0,
        startDate: new Date(sl.startYear, sl.startMonth, 1, 12, 0, 0).toISOString(),
        accountId: "", // store auto-creates linked loan account
      });
    }

    // 3. Set salary settings (forecast uses these for income credits)
    const incomeAmt = parseFloat(monthlyIncome);
    if (!isNaN(incomeAmt) && incomeAmt > 0) {
      updateSalarySettings({
        enabled: true,
        amount: incomeAmt,
        dayOfMonth: salaryDay,
      });

      // Also create salary template so generateFromTemplates produces income transactions
      addTemplate({
        description: incomeDescription.trim() || "Salary",
        amount: incomeAmt,
        category: "Salary" as TransactionCategory,
        accountId: primaryAccountId,
        dayOfMonth: salaryDay,
        isActive: true,
      });
    }

    // 4. Create expense templates (linked to selected or primary account)
    // Amounts are positive — generateFromTemplates negates non-income categories
    for (const idx of selectedSuggestions) {
      const s = SUGGESTED_EXPENSES[idx];
      const amt = parseFloat(expenseAmounts.current[s.desc] ?? "");
      if (!isNaN(amt) && amt > 0) {
        const day = expenseDays.current[s.desc] ?? s.day;
        const selectedAccName = expenseAccountIds.current[s.desc];
        const resolvedAccountId = (selectedAccName && accountIdByName[selectedAccName]) || primaryAccountId;
        addTemplate({
          description: s.desc,
          amount: amt,
          category: s.cat,
          accountId: resolvedAccountId,
          dayOfMonth: Math.min(Math.max(day, 1), 28),
          isActive: true,
        });
      }
    }

    // 4b. Create custom bill templates
    for (const bill of customBills) {
      const amt = parseFloat(bill.amount);
      if (bill.desc.trim() && !isNaN(amt) && amt > 0) {
        addTemplate({
          description: bill.desc.trim(),
          amount: amt,
          category: "Other" as TransactionCategory,
          accountId: primaryAccountId,
          dayOfMonth: Math.min(Math.max(bill.day, 1), 28),
          isActive: true,
        });
      }
    }

    // 5. Transaction generation handled automatically by store's useEffect
    //    when recurringTemplates state updates (no setTimeout needed)

    // 6. Save user profile (name is required from onboarding)
    setUserProfile({ name: userName.trim(), email: "", createdAt: new Date().toISOString() });

    markOnboardingDone();
    setShow(false);
    // Start the guided tour immediately after onboarding
    setTimeout(() => startTour(), 400);
  }, [
    userName,
    selectedCurrency,
    setupAccounts,
    setupLoans,
    monthlyIncome,
    incomeDescription,
    salaryDay,
    selectedSuggestions,
    customBills,
    setCurrencyCode,
    addAccount,
    addTemplate,
    addTransaction,
    updateSalarySettings,
    addLoan,
    setUserProfile,
    startTour,
  ]);

  const handleSkip = useCallback(() => {
    markOnboardingDone();
    setShow(false);
  }, []);

  if (!show) return null;

  const filteredCurrencies = CURRENCIES.filter(
    (c) =>
      currencySearch === "" ||
      c.name.toLowerCase().includes(currencySearch.toLowerCase()) ||
      c.code.toLowerCase().includes(currencySearch.toLowerCase()) ||
      c.symbol.includes(currencySearch)
  );

  const sym = CURRENCIES.find((c) => c.code === selectedCurrency)?.symbol ?? "$";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[110] flex items-center justify-center bg-background/80 backdrop-blur-sm"
      >
        {/* ── User Picker Screen ── */}
        {showPicker ? (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ delay: 0.1, duration: 0.3 }}
            className="relative w-full max-w-md mx-4 rounded-2xl border bg-card shadow-2xl shadow-primary/10 overflow-hidden"
          >
            <div className="p-8 text-center">
              <div className="flex justify-center mb-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-brand shadow-lg shadow-primary/25">
                  <img src="/logo.png" alt="CashCurve" className="h-12 w-12 rounded-xl" />
                </div>
              </div>
              <h2 className="text-2xl font-bold tracking-tight mb-1">Welcome Back!</h2>
              <p className="text-sm text-muted-foreground mb-6">
                Who&apos;s using CashCurve today?
              </p>

              <div className="space-y-2 mb-6">
                {archivedUsers.map((u) => (
                  <button
                    key={u.key}
                    onClick={() => handlePickUser(u.name)}
                    className="w-full flex items-center gap-3 rounded-xl border border-border p-4 text-left transition-all hover:bg-accent hover:border-primary/30 hover:shadow-md active:scale-[0.98]"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary shrink-0">
                      <User className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{u.name}</p>
                      <p className="text-xs text-muted-foreground">Continue with saved data</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </button>
                ))}
              </div>

              <div className="relative mb-4">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t" /></div>
                <div className="relative flex justify-center text-xs"><span className="bg-card px-2 text-muted-foreground">or</span></div>
              </div>

              <Button
                variant="outline"
                onClick={() => setShowPicker(false)}
                className="w-full gap-2"
              >
                <UserPlus className="h-4 w-4" /> New User
              </Button>
            </div>
          </motion.div>
        ) : (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ delay: 0.1, duration: 0.3 }}
          className="relative w-full max-w-xl mx-4 rounded-2xl border bg-card shadow-2xl shadow-primary/10 overflow-hidden max-h-[90vh] flex flex-col"
        >
          {/* Progress bar */}
          <div className="h-1 bg-muted">
            <motion.div
              className="h-full bg-gradient-brand"
              initial={{ width: 0 }}
              animate={{ width: `${((step + 1) / totalSteps) * 100}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>

          {/* Content — scrollable */}
          <div className="flex-1 overflow-y-auto p-8">
            <AnimatePresence mode="wait">
              {/* ── Step 0: Welcome Intro ── */}
              {step === 0 && (
                <motion.div
                  key="step-intro"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ duration: 0.2 }}
                  className="text-center"
                >
                  <div className="flex justify-center mb-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-brand shadow-lg shadow-primary/25">
                      <img src="/logo.png" alt="CashCurve" className="h-12 w-12 rounded-xl" />
                    </div>
                  </div>

                  <h2 className="text-2xl font-bold tracking-tight mb-2">Hey there! 👋</h2>
                  <p className="text-lg text-muted-foreground mb-6">
                    Welcome to <span className="text-foreground font-semibold">CashCurve</span> — your personal money sidekick
                  </p>

                  <div className="text-left space-y-3 mb-8 bg-accent/30 rounded-xl p-5">
                    <p className="text-sm font-medium text-foreground mb-3">Here&apos;s what I can help you with:</p>
                    <div className="flex items-start gap-3 text-sm text-muted-foreground">
                      <span className="text-base shrink-0">📊</span>
                      <span>Track all your accounts, spending &amp; income in one place</span>
                    </div>
                    <div className="flex items-start gap-3 text-sm text-muted-foreground">
                      <span className="text-base shrink-0">🔮</span>
                      <span>Forecast your cash flow so you&apos;re never caught off guard</span>
                    </div>
                    <div className="flex items-start gap-3 text-sm text-muted-foreground">
                      <span className="text-base shrink-0">🤖</span>
                      <span>Chat with an AI advisor about your money moves</span>
                    </div>
                    <div className="flex items-start gap-3 text-sm text-muted-foreground">
                      <span className="text-base shrink-0">🔔</span>
                      <span>Get nudges before bills sneak up on you</span>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground leading-relaxed">
                    I&apos;ll ask a few quick questions to set things up — just the basics like
                    your accounts and monthly expenses so I can actually be useful! 😄
                  </p>

                  <p className="text-xs text-muted-foreground mt-4 leading-relaxed">
                    💬 Spot a bug or have an idea? You can report issues anytime from your profile menu (top-right corner).
                  </p>
                </motion.div>
              )}

              {/* ── Step 1: Name + Currency ── */}
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-brand shadow-lg shadow-primary/25">
                      <img src="/logo.png" alt="CashCurve" className="h-7 w-7 rounded-lg" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold tracking-tight">First things first 🤝</h2>
                      <p className="text-sm text-muted-foreground">Tell us a bit about yourself</p>
                    </div>
                  </div>

                  <div className="mt-4 mb-5">
                    <label className="text-sm font-medium mb-1.5 block">
                      What&apos;s your name? <span className="text-destructive">*</span>
                    </label>
                    <Input
                      placeholder="Your name"
                      value={userName}
                      onChange={(e) => handleNameChange(e.target.value)}
                      autoFocus
                    />
                    <p className="text-xs text-muted-foreground mt-1">This is how we&apos;ll greet you in the app</p>

                    {/* Restore archived data banner */}
                    {foundArchive && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-3 rounded-xl border border-safe/30 bg-safe/10 p-4"
                      >
                        <p className="text-sm font-medium mb-1">Welcome back, {userName.trim()}! 👋</p>
                        <p className="text-xs text-muted-foreground mb-3">
                          We found your previously saved data. Want to pick up where you left off?
                        </p>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={handleRestore} className="gap-1.5">
                            <RotateCcw className="h-3.5 w-3.5" /> Restore My Data
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setFoundArchive(false)}>
                            Start Fresh
                          </Button>
                        </div>
                      </motion.div>
                    )}
                  </div>

                  <p className="text-sm text-muted-foreground mb-4">
                    Now pick your currency — this is used across all your accounts and reports.
                  </p>

                  {/* Currency search */}
                  <div className="relative mb-3">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search currencies..."
                      value={currencySearch}
                      onChange={(e) => setCurrencySearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>

                  {/* Currency grid */}
                  <div className="grid grid-cols-2 gap-2 max-h-[280px] overflow-y-auto pr-1">
                    {filteredCurrencies.map((c) => (
                      <button
                        key={c.code}
                        onClick={() => setSelectedCurrency(c.code)}
                        className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                          selectedCurrency === c.code
                            ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                            : "border-border hover:bg-accent/50"
                        }`}
                      >
                        <span className="text-lg font-semibold w-8 text-center">{c.symbol}</span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{c.code}</p>
                          <p className="text-[11px] text-muted-foreground truncate">{c.name}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* ── Step 2: Accounts ── */}
              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-chart-2/15 text-chart-2">
                      <Wallet className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold">Your Accounts</h2>
                      <p className="text-sm text-muted-foreground">Where does your money live?</p>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground mt-3 mb-5 leading-relaxed">
                    Add at least one account so we can track your balance and forecast your cash flow. 
                    You can always add more later.
                  </p>

                  <div className="space-y-4">
                    {setupAccounts.map((acc, idx) => (
                      <div key={idx} className="rounded-xl border p-4 space-y-3 relative">
                        {setupAccounts.length > 1 && (
                          <button
                            onClick={() => removeSetupAccount(idx)}
                            className="absolute top-3 right-3 text-muted-foreground hover:text-destructive transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}

                        {/* Account type selector */}
                        <div className="grid grid-cols-3 gap-1.5">
                          {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              onClick={() => updateSetupAccount(idx, "type", opt.value)}
                              className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs transition-all ${
                                acc.type === opt.value
                                  ? "border-primary bg-primary/10 text-primary font-medium"
                                  : "border-border text-muted-foreground hover:bg-accent/50"
                              }`}
                            >
                              <opt.icon className="h-3.5 w-3.5 shrink-0" />
                              {opt.label}
                            </button>
                          ))}
                        </div>

                        {/* Name + Institution */}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Account Name</label>
                            <Input
                              placeholder="e.g. Main Checking"
                              value={acc.name}
                              onChange={(e) => updateSetupAccount(idx, "name", e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Bank / Institution</label>
                            <Input
                              placeholder="e.g. Chase (optional)"
                              value={acc.institution}
                              onChange={(e) => updateSetupAccount(idx, "institution", e.target.value)}
                            />
                          </div>
                        </div>

                        {/* Balance */}
                        <div>
                          <label className="text-xs text-muted-foreground mb-1 block">
                            {acc.type === "credit"
                              ? "Amount owed"
                              : "Current balance"}
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                              {sym}
                            </span>
                            <Input
                              type="number"
                              placeholder="0"
                              value={acc.balance}
                              onChange={(e) => updateSetupAccount(idx, "balance", e.target.value)}
                              className="pl-8"
                              min="0"
                              step="any"
                            />
                          </div>
                        </div>

                        {/* Credit Card billing & payment due dates */}
                        {acc.type === "credit" && (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-xs text-muted-foreground mb-1 block">
                                Bill Generation Day
                              </label>
                              <Input
                                type="number"
                                placeholder="e.g. 15"
                                value={acc.billingDay}
                                onChange={(e) => updateSetupAccount(idx, "billingDay", e.target.value)}
                                min={1}
                                max={28}
                                className="text-sm"
                              />
                            </div>
                            <div>
                              <label className="text-xs text-muted-foreground mb-1 block">
                                Payment Due Day
                              </label>
                              <Input
                                type="number"
                                placeholder="e.g. 5"
                                value={acc.paymentDueDay}
                                onChange={(e) => updateSetupAccount(idx, "paymentDueDay", e.target.value)}
                                min={1}
                                max={28}
                                className="text-sm"
                              />
                            </div>
                            <p className="col-span-2 text-[10px] text-muted-foreground -mt-1">
                              We&apos;ll remind you before payment is due to avoid interest
                            </p>
                          </div>
                        )}

                      </div>
                    ))}
                  </div>

                  <Button
                    variant="ghost"
                    onClick={addSetupAccount}
                    className="w-full mt-3 gap-2 text-muted-foreground"
                  >
                    <Plus className="h-4 w-4" />
                    Add another account
                  </Button>
                </motion.div>
              )}

              {/* ── Step 3: Monthly Income ── */}
              {step === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-safe/15 text-safe">
                      <TrendingUp className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold">Monthly Income</h2>
                      <p className="text-sm text-muted-foreground">How much comes in each month?</p>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground mt-3 mb-6 leading-relaxed">
                    This powers your 30-day cash forecast. Without it, we can&apos;t predict when money lands in your account. 
                    <span className="text-foreground font-medium"> Skip if you prefer to add transactions manually.</span>
                  </p>

                  <div className="rounded-xl border p-5 space-y-4">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Income source</label>
                      <Input
                        placeholder="e.g. Salary, Freelance, Pension"
                        value={incomeDescription}
                        onChange={(e) => setIncomeDescription(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Monthly amount (after tax)</label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                          {sym}
                        </span>
                        <Input
                          type="number"
                          placeholder="0"
                          value={monthlyIncome}
                          onChange={(e) => setMonthlyIncome(e.target.value)}
                          className="pl-8 text-lg h-10"
                          min="0"
                          step="any"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">
                        Which day of the month do you get paid?
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {[1, 5, 10, 15, 20, 25, 28].map((d) => (
                          <button
                            key={d}
                            onClick={() => setSalaryDay(d)}
                            className={`rounded-lg border px-3 py-1.5 text-sm transition-all ${
                              salaryDay === d
                                ? "border-primary bg-primary/10 text-primary font-medium"
                                : "border-border text-muted-foreground hover:bg-accent/50"
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ── Step 4: Recurring Expenses ── */}
              {step === 4 && (
                <motion.div
                  key="step-4"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-risk/15 text-risk">
                      <Banknote className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold">Monthly Bills</h2>
                      <p className="text-sm text-muted-foreground">What do you pay every month?</p>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground mt-3 mb-5 leading-relaxed">
                    Tap the bills that apply to you, then enter amounts. This helps us spot low-balance 
                    risks before they happen.
                    <span className="text-foreground font-medium"> You can skip this and add them later.</span>
                  </p>

                  {/* Suggestion chips */}
                  <div className="flex flex-wrap gap-2 mb-4">
                    {SUGGESTED_EXPENSES.map((s, idx) => (
                      <button
                        key={idx}
                        onClick={() => toggleSuggestion(idx)}
                        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-all ${
                          selectedSuggestions.has(idx)
                            ? "border-primary bg-primary/10 text-primary font-medium"
                            : "border-border text-muted-foreground hover:bg-accent/50"
                        }`}
                      >
                        {selectedSuggestions.has(idx) && <Check className="h-3 w-3" />}
                        {s.desc}
                      </button>
                    ))}
                  </div>

                  {/* Amount, day & account inputs for selected expenses */}
                  {expenses.length > 0 && (
                    <div className="space-y-2 mb-4">
                      {expenses.map((exp) => (
                        <div key={exp.description} className="rounded-lg border p-3 space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm flex-1 min-w-0 truncate font-medium">{exp.description}</span>
                            <div className="relative w-24 shrink-0">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                                {sym}
                              </span>
                              <Input
                                type="number"
                                placeholder="0"
                                value={exp.amount}
                                onChange={(e) => updateExpenseAmount(exp.description, e.target.value)}
                                className="pl-7 text-sm"
                                min="0"
                                step="any"
                              />
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[10px] text-muted-foreground whitespace-nowrap">Day</span>
                              <Input
                                type="number"
                                value={exp.dayOfMonth}
                                onChange={(e) => updateExpenseDay(exp.description, parseInt(e.target.value) || 10)}
                                className="w-14 text-sm text-center"
                                min={1}
                                max={28}
                              />
                            </div>
                          </div>
                          {/* Account picker */}
                          {setupAccounts.filter((a) => a.name.trim()).length > 1 && (
                            <select
                              value={exp.accountId ?? ""}
                              onChange={(e) => updateExpenseAccountId(exp.description, e.target.value)}
                              className="w-full rounded-md border bg-popover text-popover-foreground px-2 py-1 text-xs"
                            >
                              <option value="">Pay from: Primary account</option>
                              {setupAccounts.filter((a) => a.name.trim()).map((a, i) => (
                                <option key={i} value={a.name.trim()}>
                                  {a.type === "credit" ? "💳" : "🏦"} {a.name.trim()}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Custom bills */}
                  {customBills.length > 0 && (
                    <div className="space-y-2 mb-3">
                      <p className="text-xs text-muted-foreground font-medium">Custom bills</p>
                      {customBills.map((bill, idx) => (
                        <div key={idx} className="flex items-center gap-2 rounded-lg border p-3">
                          <Input
                            placeholder="Bill name"
                            value={bill.desc}
                            onChange={(e) => updateCustomBill(idx, "desc", e.target.value)}
                            className="text-sm flex-1"
                          />
                          <div className="relative w-20 shrink-0">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                              {sym}
                            </span>
                            <Input
                              type="number"
                              placeholder="0"
                              value={bill.amount}
                              onChange={(e) => updateCustomBill(idx, "amount", e.target.value)}
                              className="pl-7 text-sm"
                              min="0"
                            />
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[10px] text-muted-foreground">Day</span>
                            <Input
                              type="number"
                              value={bill.day}
                              onChange={(e) => updateCustomBill(idx, "day", parseInt(e.target.value) || 10)}
                              className="w-14 text-sm text-center"
                              min={1}
                              max={28}
                            />
                          </div>
                          <button onClick={() => removeCustomBill(idx)} className="text-muted-foreground hover:text-destructive">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <Button
                    variant="ghost"
                    onClick={addCustomBill}
                    className="w-full gap-2 text-muted-foreground"
                  >
                    <Plus className="h-4 w-4" />
                    Add a custom bill
                  </Button>
                </motion.div>
              )}

              {/* ── Step 5: Loans ── */}
              {step === 5 && (
                <motion.div
                  key="step-5"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-caution/15 text-caution">
                      <HandCoins className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold">Loans</h2>
                      <p className="text-sm text-muted-foreground">Track your active loans & EMIs</p>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground mt-3 mb-5 leading-relaxed">
                    Add any active loans — home, car, student, personal, etc. We&apos;ll track payoff progress and EMI impact on your cash flow.
                    <span className="text-foreground font-medium"> You can skip this and add them later from the Loans page.</span>
                  </p>

                  <div className="space-y-4">
                    {setupLoans.map((loan, idx) => (
                      <div key={idx} className="rounded-xl border p-4 space-y-3 relative">
                        {setupLoans.length > 0 && (
                          <button
                            onClick={() => removeSetupLoan(idx)}
                            className="absolute top-3 right-3 text-muted-foreground hover:text-destructive transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}

                        {/* Loan name */}
                        <div>
                          <label className="text-xs text-muted-foreground mb-1 block">Loan Name</label>
                          <Input
                            placeholder="e.g. Home Loan SBI"
                            value={loan.name}
                            onChange={(e) => updateSetupLoan(idx, "name", e.target.value)}
                          />
                        </div>

                        {/* Loan type */}
                        <div>
                          <label className="text-xs text-muted-foreground mb-1 block">Type</label>
                          <div className="grid grid-cols-4 gap-1">
                            {LOAN_TYPES.map((lt) => (
                              <button
                                key={lt}
                                onClick={() => updateSetupLoan(idx, "loanType", lt)}
                                className={`rounded-md border px-2 py-1 text-[11px] transition-all ${
                                  loan.loanType === lt
                                    ? "border-primary bg-primary/10 text-primary font-medium"
                                    : "border-border text-muted-foreground hover:bg-accent/50"
                                }`}
                              >
                                {lt}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Total amount + Outstanding */}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Total Amount</label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{sym}</span>
                              <Input
                                type="number"
                                placeholder="e.g. 5000000"
                                value={loan.principalAmount}
                                onChange={(e) => updateSetupLoan(idx, "principalAmount", e.target.value)}
                                className="pl-8 text-sm"
                                min="0"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Outstanding</label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{sym}</span>
                              <Input
                                type="number"
                                placeholder="e.g. 3500000"
                                value={loan.outstandingBalance}
                                onChange={(e) => updateSetupLoan(idx, "outstandingBalance", e.target.value)}
                                className="pl-8 text-sm"
                                min="0"
                              />
                            </div>
                          </div>
                        </div>

                        {/* EMI + EMI Day */}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Monthly EMI</label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{sym}</span>
                              <Input
                                type="number"
                                placeholder="e.g. 35000"
                                value={loan.emiAmount}
                                onChange={(e) => updateSetupLoan(idx, "emiAmount", e.target.value)}
                                className="pl-8 text-sm"
                                min="0"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">EMI Day (1–28)</label>
                            <Input
                              type="number"
                              value={loan.emiDay}
                              onChange={(e) => updateSetupLoan(idx, "emiDay", Math.min(Math.max(parseInt(e.target.value) || 1, 1), 28))}
                              className="text-sm"
                              min={1}
                              max={28}
                            />
                          </div>
                        </div>

                        {/* Interest rate + tenure */}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Interest Rate (%) <span className="text-muted-foreground/60">optional</span></label>
                            <Input
                              type="number"
                              placeholder="e.g. 8.5"
                              value={loan.interestRate}
                              onChange={(e) => updateSetupLoan(idx, "interestRate", e.target.value)}
                              className="text-sm"
                              min="0"
                              step="0.1"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Tenure (Years)</label>
                            <Input
                              type="number"
                              placeholder="e.g. 20"
                              value={loan.tenureYears}
                              onChange={(e) => updateSetupLoan(idx, "tenureYears", e.target.value)}
                              className="text-sm"
                              min="0"
                              step="1"
                            />
                          </div>
                        </div>

                        {/* Start month & year */}
                        <div>
                          <label className="text-xs text-muted-foreground mb-1 block">Loan Start</label>
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={loan.startMonth}
                              onChange={(e) => updateSetupLoan(idx, "startMonth", parseInt(e.target.value))}
                              className="w-full rounded-md border bg-popover text-popover-foreground px-3 py-2 text-sm"
                            >
                              {MONTHS.map((m, i) => (
                                <option key={m} value={i}>{m}</option>
                              ))}
                            </select>
                            <Input
                              type="number"
                              value={loan.startYear}
                              onChange={(e) => updateSetupLoan(idx, "startYear", parseInt(e.target.value) || now.getFullYear())}
                              className="text-sm"
                              min={2000}
                              max={2050}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Button
                    variant="ghost"
                    onClick={addSetupLoan}
                    className="w-full mt-3 gap-2 text-muted-foreground"
                  >
                    <Plus className="h-4 w-4" />
                    Add a loan
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── Footer ── */}
          {step === 0 ? (
            <div className="border-t p-5 flex justify-center">
              <Button onClick={() => setStep(1)} size="lg" className="gap-2 text-base px-8">
                Let&apos;s get started
                <ArrowRight className="h-5 w-5" />
              </Button>
            </div>
          ) : (
            <div className="border-t p-5 flex items-center gap-3">
              {/* Step dots */}
              <div className="flex gap-1.5">
                {Array.from({ length: totalSteps }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 rounded-full transition-all ${
                      i === step ? "w-6 bg-primary" : i < step ? "w-1.5 bg-primary/50" : "w-1.5 bg-muted-foreground/20"
                    }`}
                  />
                ))}
              </div>

              <div className="flex-1" />

              <Button variant="ghost" onClick={() => setStep((s) => s - 1)} className="gap-1.5">
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>

              {step < totalSteps - 1 ? (
                <Button
                  onClick={() => setStep((s) => s + 1)}
                  disabled={!canProceed()}
                  className="gap-1.5"
                >
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button onClick={handleFinish} className="gap-1.5">
                  <Sparkles className="h-4 w-4" />
                  Launch CashCurve
                </Button>
              )}
            </div>
          )}
        </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
