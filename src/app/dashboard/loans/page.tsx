"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AnimatedNumber } from "@/components/animated-number";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import { ConfirmDeleteDialog, useConfirmDelete } from "@/components/confirm-delete-dialog";
import { useData } from "@/lib/store";
import {
  computeAmortization,
  computeEarlyPayoff,
  formatDuration,
  formatPayoffDate,
} from "@/lib/loan-compute";
import type { Loan, LoanType } from "@/lib/types";
import { LOAN_TYPES } from "@/lib/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  HandCoins,
  Plus,
  Trash2,
  Pencil,
  Calendar,
  TrendingDown,
  Clock,
  Coins,
  Zap,
  ChevronDown,
  ChevronUp,
  Home,
  Car,
  GraduationCap,
  User,
  CreditCard,
  Briefcase,
  HelpCircle,
  Gauge,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// ── Loan type icons & colors ──
const loanIcons: Record<LoanType, typeof Home> = {
  Home,
  Auto: Car,
  Student: GraduationCap,
  Personal: User,
  "Credit Card": CreditCard,
  Business: Briefcase,
  Other: HelpCircle,
};

const loanColors: Record<LoanType, { border: string; bg: string; text: string }> = {
  Home: { border: "border-l-chart-2", bg: "bg-chart-2/15", text: "text-chart-2" },
  Auto: { border: "border-l-safe", bg: "bg-safe/15", text: "text-safe" },
  Student: { border: "border-l-chart-4", bg: "bg-chart-4/15", text: "text-chart-4" },
  Personal: { border: "border-l-primary", bg: "bg-primary/15", text: "text-primary" },
  "Credit Card": { border: "border-l-risk", bg: "bg-risk/15", text: "text-risk" },
  Business: { border: "border-l-caution", bg: "bg-caution/15", text: "text-caution" },
  Other: { border: "border-l-muted-foreground", bg: "bg-muted/15", text: "text-muted-foreground" },
};

// ── Month options helper ──
const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
] as const;

// ── Add/Edit Loan Dialog ──
function LoanFormDialog({
  open,
  onOpenChange,
  editLoan,
  sym,
  onSave,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editLoan: Loan | null;
  sym: string;
  onSave: (data: Omit<Loan, "id" | "createdAt">) => void;
}) {
  const now = new Date();
  const editStart = editLoan?.startDate ? new Date(editLoan.startDate) : null;

  const [name, setName] = useState(editLoan?.name ?? "");
  const [type, setType] = useState<LoanType>(editLoan?.type ?? "Personal");
  const [principal, setPrincipal] = useState(editLoan?.principalAmount?.toString() ?? "");
  const [outstanding, setOutstanding] = useState(editLoan?.outstandingBalance?.toString() ?? "");
  const [rate, setRate] = useState(editLoan?.interestRate ? editLoan.interestRate.toString() : "");
  const [emi, setEmi] = useState(editLoan?.emiAmount?.toString() ?? "");
  const [emiDay, setEmiDay] = useState(editLoan?.emiDay?.toString() ?? "5");
  const [tenureYears, setTenureYears] = useState(editLoan?.tenureYears?.toString() ?? "");
  const [startMonth, setStartMonth] = useState(
    editStart ? editStart.getMonth().toString() : now.getMonth().toString()
  );
  const [startYear, setStartYear] = useState(
    editStart ? editStart.getFullYear().toString() : now.getFullYear().toString()
  );

  const canSave =
    name.trim() &&
    parseFloat(principal) > 0 &&
    parseFloat(outstanding) > 0 &&
    parseFloat(emi) > 0;

  function handleSave() {
    if (!canSave) return;
    const m = parseInt(startMonth);
    const y = parseInt(startYear) || now.getFullYear();
    const startDate = new Date(y, m, 1, 12, 0, 0).toISOString();
    onSave({
      name: name.trim(),
      type,
      principalAmount: parseFloat(principal),
      outstandingBalance: parseFloat(outstanding),
      interestRate: parseFloat(rate) || 0,
      emiAmount: parseFloat(emi),
      emiDay: Math.min(Math.max(parseInt(emiDay) || 5, 1), 28),
      tenureYears: parseFloat(tenureYears) || 0,
      accountId: editLoan?.accountId ?? "",
      startDate,
    });
    onOpenChange(false);
  }

  // Year range for picker: 20 years back → 5 years ahead
  const yearOptions: number[] = [];
  for (let y = now.getFullYear() - 20; y <= now.getFullYear() + 5; y++) yearOptions.push(y);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editLoan ? "Edit Loan" : "Add Loan"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-2">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Loan Name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Home Loan SBI" />
          </div>

          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Type</label>
            <div className="flex flex-wrap gap-1.5">
              {LOAN_TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={`rounded-full border px-3 py-1 text-xs transition-all ${
                    type === t
                      ? "border-primary bg-primary/10 text-primary font-medium"
                      : "border-border text-muted-foreground hover:bg-accent/50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Total Amount</label>
              <div className="relative">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{sym}</span>
                <Input type="number" value={principal} onChange={(e) => setPrincipal(e.target.value)} className="pl-6" min="0" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Outstanding Balance</label>
              <div className="relative">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{sym}</span>
                <Input type="number" value={outstanding} onChange={(e) => setOutstanding(e.target.value)} className="pl-6" min="0" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Monthly EMI</label>
              <div className="relative">
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{sym}</span>
                <Input type="number" value={emi} onChange={(e) => setEmi(e.target.value)} className="pl-6" min="0" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">EMI Day (1–28)</label>
              <Input type="number" value={emiDay} onChange={(e) => setEmiDay(e.target.value)} min={1} max={28} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Interest Rate (% p.a.)</label>
              <Input type="number" value={rate} onChange={(e) => setRate(e.target.value)} step="0.1" min="0" placeholder="Optional" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Tenure (Years)</label>
              <Input type="number" value={tenureYears} onChange={(e) => setTenureYears(e.target.value)} min="0" step="1" placeholder="e.g. 20" />
            </div>
          </div>

          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Loan Start (Month & Year)</label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={startMonth}
                onChange={(e) => setStartMonth(e.target.value)}
                className="w-full rounded-md border bg-popover text-popover-foreground px-3 py-2 text-sm"
              >
                {MONTHS.map((m, i) => (
                  <option key={m} value={i}>{m}</option>
                ))}
              </select>
              <select
                value={startYear}
                onChange={(e) => setStartYear(e.target.value)}
                className="w-full rounded-md border bg-popover text-popover-foreground px-3 py-2 text-sm"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>

          <Button onClick={handleSave} disabled={!canSave} className="w-full mt-2">
            {editLoan ? "Save Changes" : "Add Loan"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Loan Card with details ──
function LoanCard({
  loan,
  sym,
  onEdit,
  onDelete,
}: {
  loan: Loan;
  sym: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [extraEmi, setExtraEmi] = useState("");

  const summary = useMemo(() => computeAmortization(loan), [loan]);
  const progressPct = Math.round(
    ((loan.principalAmount - loan.outstandingBalance) / loan.principalAmount) * 100
  );

  const earlyPayoffScenarios = useMemo(() => {
    const base = loan.emiAmount;
    const extras = [
      Math.round(base * 0.1),
      Math.round(base * 0.25),
      Math.round(base * 0.5),
    ].filter((e) => e > 0);
    const custom = parseFloat(extraEmi);
    if (!isNaN(custom) && custom > 0 && !extras.includes(custom)) {
      extras.push(custom);
    }
    return computeEarlyPayoff(loan, extras);
  }, [loan, extraEmi]);

  const Icon = loanIcons[loan.type] ?? HelpCircle;
  const colors = loanColors[loan.type] ?? loanColors.Other;

  // Chart data: show balance over time (sampled)
  const chartData = useMemo(() => {
    const step = Math.max(1, Math.floor(summary.schedule.length / 30));
    return summary.schedule
      .filter((_, i) => i % step === 0 || i === summary.schedule.length - 1)
      .map((e) => ({
        date: formatPayoffDate(e.date),
        balance: e.balance,
        interest: e.interest,
      }));
  }, [summary]);

  return (
    <Card className={`border-l-4 ${colors.border} transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5`}>
      <CardContent className="pt-5">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${colors.bg} ${colors.text}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold">{loan.name}</h3>
              <div className="flex items-center gap-2 mt-0.5">
                <Badge variant="outline" className="text-[10px]">{loan.type}</Badge>
                {summary.effectiveRate > 0 && (
                  <span className="text-[10px] text-muted-foreground">
                    {summary.effectiveRate}% p.a.{loan.interestRate === 0 && summary.effectiveRate > 0 ? " (derived)" : ""}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-risk" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          <div>
            <p className="text-[10px] text-muted-foreground">Outstanding</p>
            <p className="text-sm font-bold font-mono">
              {sym}<AnimatedNumber value={loan.outstandingBalance} />
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Monthly EMI</p>
            <p className="text-sm font-bold font-mono">
              {sym}<AnimatedNumber value={loan.emiAmount} />
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Time Left</p>
            <p className="text-sm font-bold">{formatDuration(summary.monthsRemaining)}</p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Payoff Date</p>
            <p className="text-sm font-bold">{formatPayoffDate(summary.payoffDate)}</p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-4">
          <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
            <span>{progressPct}% paid off</span>
            <span>{sym}{loan.outstandingBalance.toLocaleString()} remaining</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                progressPct >= 75
                  ? "bg-safe"
                  : progressPct >= 40
                  ? "bg-caution"
                  : "bg-risk"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Interest vs Principal summary */}
        <div className="grid grid-cols-2 gap-3 mt-4 p-3 rounded-lg bg-muted/30">
          <div>
            <p className="text-[10px] text-muted-foreground">Total Payable</p>
            <p className="text-sm font-bold font-mono">{sym}{summary.totalPayable.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Total Interest</p>
            <p className="text-sm font-bold font-mono text-risk">
              {sym}{summary.totalInterest.toLocaleString()}
              {summary.totalInterest > 0 && loan.outstandingBalance > 0 && (
                <span className="text-[10px] font-normal text-muted-foreground ml-1">
                  ({Math.round((summary.totalInterest / loan.outstandingBalance) * 100)}%)
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Expand toggle */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center justify-center gap-1 mt-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {expanded ? "Hide Details" : "Timeline & Early Payoff"}
        </button>

        {expanded && (
          <div className="mt-3 space-y-5 animate-in fade-in slide-in-from-top-2 duration-300">
            {/* Balance chart */}
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                <TrendingDown className="h-4 w-4 text-safe" />
                Balance Timeline
              </h4>
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id={`bal-${loan.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="oklch(0.55 0.24 260)" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="oklch(0.55 0.24 260)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.35 0 0 / 0.15)" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: "oklch(0.65 0 0)" }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "oklch(0.65 0 0)" }}
                      tickFormatter={(v: number) =>
                        v >= 100000
                          ? `${(v / 100000).toFixed(1)}L`
                          : v >= 1000
                          ? `${(v / 1000).toFixed(0)}K`
                          : v.toString()
                      }
                    />
                    <Tooltip
                      contentStyle={{
                        background: "oklch(0.20 0.01 265)",
                        border: "1px solid oklch(0.30 0.01 265)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      formatter={(value: any) => [
                        `${sym}${Number(value).toLocaleString()}`,
                        "Balance",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="balance"
                      stroke="oklch(0.55 0.24 260)"
                      fill={`url(#bal-${loan.id})`}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Early payoff simulator */}
            <div>
              <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-caution" />
                Pay Off Early
              </h4>
              <p className="text-xs text-muted-foreground mb-3">
                See how much you save by paying extra each month.
              </p>

              <div className="flex gap-2 mb-3">
                <div className="relative flex-1">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{sym}</span>
                  <Input
                    type="number"
                    placeholder="Custom extra amount"
                    value={extraEmi}
                    onChange={(e) => setExtraEmi(e.target.value)}
                    className="pl-6 text-sm"
                    min="0"
                  />
                </div>
                <span className="text-xs text-muted-foreground self-center whitespace-nowrap">/mo extra</span>
              </div>

              <div className="space-y-2">
                {earlyPayoffScenarios.map((s) => (
                  <div
                    key={s.extraMonthly}
                    className="flex items-center gap-3 rounded-lg border p-3 hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-safe/15 text-safe shrink-0">
                      <Coins className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">
                        +{sym}{s.extraMonthly.toLocaleString()}/mo
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        Payoff: {formatPayoffDate(s.payoffDate)} ({formatDuration(s.monthsRemaining)})
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-safe">
                        Save {sym}{s.interestSaved.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {s.monthsSaved} mo faster
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Main Page ──
export default function LoansPage() {
  const { loans, addLoan, updateLoan, deleteLoan, currency } = useData();
  const sym = currency.symbol;
  const [showForm, setShowForm] = useState(false);
  const [editLoan, setEditLoan] = useState<Loan | null>(null);
  const { state: delState, confirmDelete, close: closeDelete } = useConfirmDelete();

  const totals = useMemo(() => {
    let totalOutstanding = 0;
    let totalEmi = 0;
    let totalInterest = 0;
    for (const l of loans) {
      totalOutstanding += l.outstandingBalance;
      totalEmi += l.emiAmount;
      const summ = computeAmortization(l);
      totalInterest += summ.totalInterest;
    }
    return { totalOutstanding, totalEmi, totalInterest };
  }, [loans]);

  function handleSave(data: Omit<Loan, "id" | "createdAt">) {
    if (editLoan) {
      updateLoan(editLoan.id, data);
    } else {
      addLoan(data);
    }
    setEditLoan(null);
  }

  function openEdit(loan: Loan) {
    setEditLoan(loan);
    setShowForm(true);
  }

  function openAdd() {
    setEditLoan(null);
    setShowForm(true);
  }

  return (
    <StaggerContainer className="space-y-8">
      {/* Header */}
      <StaggerItem>
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Loans</h1>
            <p className="text-muted-foreground mt-1">
              Track EMIs, see timelines, and find ways to pay off faster.
            </p>
          </div>
          <Button onClick={openAdd} size="sm" className="gap-1.5">
            <Plus className="h-4 w-4" /> Add Loan
          </Button>
        </div>
      </StaggerItem>

      {/* Summary Banner */}
      {loans.length > 0 && (
        <StaggerItem>
          <Card className="bg-gradient-to-r from-risk/10 via-risk/5 to-transparent border-risk/20 transition-all duration-300 hover:shadow-lg">
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Total Outstanding</p>
                  <p className="text-3xl sm:text-4xl font-bold font-mono mt-1">
                    {sym}<AnimatedNumber value={totals.totalOutstanding} />
                  </p>
                </div>
                <div className="flex items-center gap-4 sm:gap-6">
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Monthly EMIs</p>
                    <p className="text-lg font-bold font-mono flex items-center gap-1">
                      <Clock className="h-4 w-4 text-caution" />
                      {sym}<AnimatedNumber value={totals.totalEmi} />
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Future Interest</p>
                    <p className="text-lg font-bold font-mono text-risk flex items-center gap-1">
                      <TrendingDown className="h-4 w-4" />
                      {sym}{totals.totalInterest.toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </StaggerItem>
      )}

      {/* Loan Cards */}
      {loans.length > 0 ? (
        <div className="space-y-4">
          {loans.map((loan) => (
            <StaggerItem key={loan.id}>
              <LoanCard
                loan={loan}
                sym={sym}
                onEdit={() => openEdit(loan)}
                onDelete={() => confirmDelete(`Delete ${loan.name}?`, `This will permanently remove the loan "${loan.name}" and all its data.`, () => deleteLoan(loan.id))}
              />
            </StaggerItem>
          ))}
        </div>
      ) : (
        <StaggerItem>
          <Card className="border-dashed">
            <CardContent className="py-16 text-center">
              <div className="flex justify-center mb-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
                  <HandCoins className="h-7 w-7 text-muted-foreground" />
                </div>
              </div>
              <h3 className="text-lg font-semibold">No Loans Yet</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                Add your home loan, car loan, or any EMI to track payoff timelines and discover
                how to save on interest.
              </p>
              <Button onClick={openAdd} className="mt-4 gap-1.5">
                <Plus className="h-4 w-4" /> Add Your First Loan
              </Button>
            </CardContent>
          </Card>
        </StaggerItem>
      )}

      {/* Add/Edit Dialog */}
      <LoanFormDialog
        key={editLoan?.id ?? "new"}
        open={showForm}
        onOpenChange={setShowForm}
        editLoan={editLoan}
        sym={sym}
        onSave={handleSave}
      />

      {/* Delete Confirmation */}
      <ConfirmDeleteDialog state={delState} onClose={closeDelete} />
    </StaggerContainer>
  );
}
