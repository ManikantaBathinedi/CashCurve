"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";
import { AnimatedNumber } from "@/components/animated-number";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import { ForecastChart } from "@/components/charts/forecast-chart";
import { SalarySplitCard } from "@/components/salary-split-card";
import { HealthScoreCard } from "@/components/health-score-card";
import { MonthReviewModal } from "@/components/month-review-modal";
import { useData } from "@/lib/store";
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Flame,
  Info,
  TrendingDown,
  TrendingUp,
  ArrowDownRight,
  CalendarDays,
  Wallet,
  FlaskConical,
  ArrowRight,
  CalendarClock,
  BarChart3,
  Bell,
  X,
  Banknote,
  Star,
} from "lucide-react";

function getGreeting() {
  const h = new Date().getHours();
  if (h < 5) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good night";
}

function ReviewTrigger() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Card
        className="cursor-pointer hover:border-primary/40 transition-colors group"
        onClick={() => setOpen(true)}
      >
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/15 flex items-center justify-center group-hover:bg-primary/25 transition-colors">
                <Star className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">Monthly &amp; Yearly Review</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tap to view detailed financial summaries
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
          </div>
        </CardContent>
      </Card>
      <MonthReviewModal open={open} onOpenChange={setOpen} />
    </>
  );
}

const alertIcons: Record<string, typeof AlertTriangle> = {
  caution: AlertTriangle,
  risk: Flame,
  safe: CheckCircle2,
  info: Info,
};

const alertIconColors: Record<string, string> = {
  caution: "text-caution",
  risk: "text-risk",
  safe: "text-safe",
  info: "text-chart-2",
};

const alertStyles: Record<string, string> = {
  caution: "border-l-caution bg-caution/15 hover:bg-caution/20",
  risk: "border-l-risk bg-risk/15 hover:bg-risk/20",
  safe: "border-l-safe bg-safe/15 hover:bg-safe/20",
  info: "border-l-chart-2 bg-chart-2/15 hover:bg-chart-2/20",
};

const bufferLabels: Record<string, { label: string; class: string; icon: typeof ShieldCheck }> = {
  healthy: { label: "Healthy", class: "text-safe border-safe/30 bg-safe/15", icon: ShieldCheck },
  tight: { label: "Tight", class: "text-caution border-caution/30 bg-caution/15", icon: ShieldAlert },
  risky: { label: "At Risk", class: "text-risk border-risk/30 bg-risk/15", icon: ShieldAlert },
};

export default function DashboardPage() {
  const {
    forecast,
    liquidBalance,
    spendableBalance,
    avgMonthlyExpenses,
    savingsRate,
    lastMonthSavingsRate,
    dailyAvgSpend,
    lastMonthDailyAvgSpend,
    recurringTotal,
    recurringCount,
    alerts,
    currency,
    portfolioSummary,
    reminderSettings,
    transactions,
    hasLoggedIncomeThisMonth,
    expectedMonthlyIncome,
    salaryDay,
    salarySettings,
    userProfile,
    accounts,
    healthBreakdown,
  } = useData();

  const sym = currency.symbol;
  const { days, safeUntilLabel, daysUntilRisk, lowestBalance, lowestDateLabel, endOfMonthBalance, riskWindowLabel, bufferStatus } = forecast;

  const spendableAccount = accounts.find((a) => a.type === "checking") ?? accounts.find((a) => a.type === "savings");
  const spendableAccountName = spendableAccount?.name ?? "No account";
  const spendableAccountBal = spendableAccount?.balance ?? 0;

  const bufferThreshold = Math.round(avgMonthlyExpenses * 0.25);
  const bufferInfo = bufferLabels[bufferStatus];
  const BufferIcon = bufferInfo.icon;

  const isSafe = daysUntilRisk > 14;
  const isWarning = daysUntilRisk > 5 && daysUntilRisk <= 14;

  const savingsDelta = Math.round((savingsRate - lastMonthSavingsRate) * 10) / 10;
  const dailyDelta = dailyAvgSpend - lastMonthDailyAvgSpend;
  const recentAlerts = alerts.filter((a) => !a.read).slice(0, 4);
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const [backupDismissed, setBackupDismissed] = useState(false);
  const [salaryNudgeDismissed, setSalaryNudgeDismissed] = useState(false);

  // Generate actionable alert text
  function getActionableText(alert: { type: string; title: string; description: string }) {
    if (alert.type === "risk" || alert.type === "caution") {
      return `${alert.title} → ${alert.description}`;
    }
    return `${alert.title} — ${alert.description}`;
  }

  // Map alert types to CTA actions
  function getAlertCTA(alert: { type: string; title: string }) {
    const lower = alert.title.toLowerCase();
    if (lower.includes("spending") || lower.includes("over") || lower.includes("spike"))
      return { label: "Review spending", href: "/dashboard/spending" };
    if (lower.includes("subscription") || lower.includes("recurring") || lower.includes("bill"))
      return { label: "Manage bills", href: "/dashboard/cash-flow" };
    if (lower.includes("goal"))
      return { label: "View goals", href: "/dashboard/goals" };
    if (lower.includes("balance") || lower.includes("low") || lower.includes("risk"))
      return { label: "Run a scenario", href: "/dashboard/simulator" };
    if (alert.type === "risk" || alert.type === "caution")
      return { label: "Run a scenario", href: "/dashboard/simulator" };
    return null;
  }

  return (
    <StaggerContainer className="space-y-6">
      {/* ── Daily Expense Nudge ── */}
      {reminderSettings.enabled && !nudgeDismissed && (() => {
        const todayStr = new Date().toISOString().split("T")[0];
        const loggedToday = transactions.some((t) => t.date.startsWith(todayStr) && t.amount < 0);
        if (loggedToday) return null;
        return (
          <StaggerItem>
            <div className="flex items-center gap-3 rounded-xl border border-chart-2/30 bg-chart-2/10 px-4 py-3">
              <Bell className="h-4 w-4 text-chart-2 shrink-0" />
              <p className="text-sm flex-1">
                <span className="font-medium">Hey!</span> Have you logged today&apos;s expenses?{" "}
                <Link href="/dashboard/cash-flow" className="font-medium text-chart-2 underline underline-offset-2 hover:text-chart-2/80">
                  Add now &rarr;
                </Link>
              </p>
              <button onClick={() => setNudgeDismissed(true)} className="text-muted-foreground hover:text-foreground shrink-0" aria-label="Dismiss reminder">
                <X className="h-4 w-4" />
              </button>
            </div>
          </StaggerItem>
        );
      })()}

      {/* ── Log Salary Prompt ── */}
      {salarySettings.enabled && !hasLoggedIncomeThisMonth && !salaryNudgeDismissed && new Date().getDate() >= salaryDay && (
        <StaggerItem>
          <div className="flex items-start gap-3 rounded-xl border border-safe/30 bg-safe/10 px-4 py-3">
            <Banknote className="h-5 w-5 text-safe shrink-0 mt-0.5" />
            <div className="flex-1 space-y-1">
              <p className="text-sm font-medium">
                Salary day was {salaryDay === new Date().getDate() ? "today" : `on the ${salaryDay}${salaryDay === 1 ? "st" : salaryDay === 2 ? "nd" : salaryDay === 3 ? "rd" : "th"}`} — did you receive your pay?
              </p>
              <p className="text-xs text-muted-foreground">
                Expected: {sym}{expectedMonthlyIncome.toLocaleString()}. Your actual take-home may differ due to tax, deductions, or bonuses.
              </p>
              <div className="flex gap-2 pt-1">
                <Link
                  href="/dashboard/cash-flow"
                  className="inline-flex items-center gap-1.5 rounded-md bg-safe px-3 py-1.5 text-xs font-medium text-white hover:bg-safe/90 transition-colors"
                >
                  Log Actual Salary &rarr;
                </Link>
                <button
                  onClick={() => setSalaryNudgeDismissed(true)}
                  className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
                >
                  Not yet
                </button>
              </div>
            </div>
            <button onClick={() => setSalaryNudgeDismissed(true)} className="text-muted-foreground hover:text-foreground shrink-0" aria-label="Dismiss salary prompt">
              <X className="h-4 w-4" />
            </button>
          </div>
        </StaggerItem>
      )}

      {/* ── Backup Reminder ── */}
      {!backupDismissed && transactions.length >= 5 && !localStorage.getItem("cashcurve-exported") && (
        <StaggerItem>
          <div className="flex items-center gap-3 rounded-xl border border-caution/30 bg-caution/10 px-4 py-3">
            <AlertTriangle className="h-4 w-4 text-caution shrink-0" />
            <p className="text-sm flex-1">
              <span className="font-medium">Your data lives only in this browser.</span>{" "}
              Export a backup to keep it safe.{" "}
              <Link href="/dashboard/settings" className="font-medium text-caution underline underline-offset-2 hover:text-caution/80">
                Export now &rarr;
              </Link>
            </p>
            <button onClick={() => setBackupDismissed(true)} className="text-muted-foreground hover:text-foreground shrink-0" aria-label="Dismiss backup reminder">
              <X className="h-4 w-4" />
            </button>
          </div>
        </StaggerItem>
      )}

      {/* ── Hero: Primary Insight Card ── */}
      <StaggerItem>
        <Card
          className={`relative overflow-hidden border-l-4 ${
            isSafe
              ? "border-l-safe bg-gradient-to-br from-safe/20 via-safe/8 to-transparent"
              : isWarning
              ? "border-l-caution bg-gradient-to-br from-caution/20 via-caution/8 to-transparent"
              : "border-l-risk bg-gradient-to-br from-risk/20 via-risk/8 to-transparent"
          }`}
        >
          <div className="absolute top-0 right-0 h-48 w-48 bg-primary/3 rounded-full -translate-y-16 translate-x-16 blur-3xl" />
          <CardContent className="pt-6 pb-5 relative">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground/70">Hey{userProfile?.name ? `, ${userProfile.name}` : ""} 👋</p>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  {isSafe ? (
                    <>
                      You won&apos;t run out of money{" "}
                      <span className="text-safe">this month</span>.
                    </>
                  ) : isWarning ? (
                    <>
                      <span className="text-caution">Watch out</span> — your
                      balance dips around {safeUntilLabel}
                    </>
                  ) : (
                    <>
                      You might{" "}
                      <span className="text-risk">run short</span> around{" "}
                      {safeUntilLabel}. Let&apos;s fix that.
                    </>
                  )}
                </h1>
                <p className="text-sm text-muted-foreground max-w-xl">
                  {isSafe
                    ? "Relax — everything's covered. Your balance stays above your safety buffer the entire month."
                    : `Your balance may drop to ${lowestBalance < 0 ? "-" : ""}${sym}${Math.abs(lowestBalance).toLocaleString()} on ${lowestDateLabel}. A small adjustment now keeps you safe.`}
                </p>
                {!isSafe && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href="/dashboard/simulator"
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-white transition-colors ${
                        isWarning ? "bg-caution hover:bg-caution/90" : "bg-risk hover:bg-risk/90"
                      }`}
                    >
                      <FlaskConical className="h-3.5 w-3.5" />
                      Run a Scenario
                    </Link>
                    <Link
                      href="/dashboard/cash-flow"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 bg-foreground/5 px-3.5 py-2 text-xs font-medium hover:bg-foreground/10 transition-colors"
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      Review Upcoming Bills
                    </Link>
                    <Link
                      href="/dashboard/spending"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-foreground/15 bg-foreground/5 px-3.5 py-2 text-xs font-medium hover:bg-foreground/10 transition-colors"
                    >
                      <ArrowDownRight className="h-3.5 w-3.5" />
                      Cut Spending
                    </Link>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Badge
                  variant="outline"
                  className={`gap-1.5 px-3 py-1.5 ${bufferInfo.class}`}
                >
                  <BufferIcon className="h-3.5 w-3.5" />
                  {bufferInfo.label}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </StaggerItem>

      {/* ── Foresight Metric Cards ── */}
      <div data-tour="dashboard-kpis" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Lowest Dip */}
        <StaggerItem>
          <Card className="relative overflow-hidden border-t-2 border-t-risk/50 bg-gradient-to-br from-risk/20 to-transparent transition-all duration-300 hover:shadow-lg hover:shadow-risk/5 hover:-translate-y-0.5">
            <div className="absolute top-0 right-0 h-24 w-24 bg-risk/20 rounded-full -translate-y-8 translate-x-8" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-1.5">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  30-Day Low
                </CardTitle>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger className="cursor-help">
                      <Info className="h-3.5 w-3.5 text-muted-foreground/50" />
                    </TooltipTrigger>
                    <TooltipContent side="bottom">The lowest point your balance will hit in the next 30 days, based on upcoming bills and spending habits.</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <TrendingDown className="h-4 w-4 text-risk/60" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl sm:text-3xl font-bold font-mono ${lowestBalance < bufferThreshold ? "text-risk" : ""}`}>
                {lowestBalance < 0 ? "-" : ""}{sym}<AnimatedNumber value={Math.abs(lowestBalance)} />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                on {lowestDateLabel} · {spendableAccountName}
              </p>
            </CardContent>
          </Card>
        </StaggerItem>

        {/* End of Month Balance */}
        <StaggerItem>
          <Card className="relative overflow-hidden border-t-2 border-t-chart-2/50 bg-gradient-to-br from-chart-2/20 to-transparent transition-all duration-300 hover:shadow-lg hover:shadow-chart-2/5 hover:-translate-y-0.5">
            <div className="absolute top-0 right-0 h-24 w-24 bg-chart-2/20 rounded-full -translate-y-8 translate-x-8" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-1.5">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Month-End Balance
                </CardTitle>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger className="cursor-help">
                      <Info className="h-3.5 w-3.5 text-muted-foreground/50" />
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Projected balance on the last day of this month after all expected income and expenses.</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <CalendarDays className="h-4 w-4 text-chart-2/60" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl sm:text-3xl font-bold font-mono ${endOfMonthBalance < 0 ? "text-risk" : ""}`}>
                {endOfMonthBalance < 0 ? "-" : ""}{sym}<AnimatedNumber value={Math.abs(endOfMonthBalance)} />
              </div>
              <p className="text-xs mt-1">
                {endOfMonthBalance >= spendableBalance ? (
                  <span className="text-safe">+{sym}{(endOfMonthBalance - spendableBalance).toLocaleString()} surplus</span>
                ) : (
                  <span className="text-risk">−{sym}{(spendableBalance - endOfMonthBalance).toLocaleString()} deficit</span>
                )}
                <span className="text-muted-foreground"> · {spendableAccountName}</span>
              </p>
            </CardContent>
          </Card>
        </StaggerItem>

        {/* Risk Zone */}
        <StaggerItem>
          <Card className="relative overflow-hidden border-t-2 border-t-caution/50 bg-gradient-to-br from-caution/20 to-transparent transition-all duration-300 hover:shadow-lg hover:shadow-caution/5 hover:-translate-y-0.5">
            <div className="absolute top-0 right-0 h-24 w-24 bg-caution/20 rounded-full -translate-y-8 translate-x-8" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-1.5">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Risk Zone
                </CardTitle>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger className="cursor-help">
                      <Info className="h-3.5 w-3.5 text-muted-foreground/50" />
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Days when your balance may drop below your safety buffer (25% of monthly expenses). &quot;None&quot; means you&apos;re safe all month.</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <AlertTriangle className="h-4 w-4 text-caution/60" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${riskWindowLabel === "None" ? "text-safe" : "text-caution"}`}>
                {riskWindowLabel}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {riskWindowLabel === "None" ? "No low-balance days ahead" : "Balance below safety buffer"}
              </p>
            </CardContent>
          </Card>
        </StaggerItem>

        {/* Spendable Balance */}
        <StaggerItem>
          <Card className="relative overflow-hidden border-t-2 border-t-safe/50 bg-gradient-to-br from-safe/20 to-transparent transition-all duration-300 hover:shadow-lg hover:shadow-safe/5 hover:-translate-y-0.5">
            <div className="absolute top-0 right-0 h-24 w-24 bg-safe/20 rounded-full -translate-y-8 translate-x-8" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-1.5">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Spendable Balance
                </CardTitle>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger className="cursor-help">
                      <Info className="h-3.5 w-3.5 text-muted-foreground/50" />
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Balance in your salary (checking) account — the money you can spend day-to-day. Falls back to savings if no checking account exists.</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <Wallet className="h-4 w-4 text-safe/60" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl sm:text-3xl font-bold font-mono ${spendableAccountBal < 0 ? "text-risk" : ""}`}>
                {spendableAccountBal < 0 ? "-" : ""}{sym}<AnimatedNumber value={Math.abs(spendableAccountBal)} />
              </div>
              <p className="text-xs text-muted-foreground mt-1 truncate">
                {spendableAccountName}
              </p>
            </CardContent>
          </Card>
        </StaggerItem>
      </div>

      {/* ── The CashCurve: 30-Day Forecast Chart + Alerts ── */}
      <div className="grid gap-4 lg:grid-cols-7">
        <StaggerItem className="lg:col-span-4">
          <Card data-tour="dashboard-chart" className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  The CashCurve
                  <Badge variant="outline" className="text-[10px] font-normal border-chart-2/30 text-chart-2">
                    30-day forecast
                  </Badge>
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-1">Projected daily balance based on your recurring bills &amp; spending</p>
              </div>
              <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "oklch(0.765 0.177 163.223)" }} />
                  Today
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "oklch(0.645 0.246 16.439)" }} />
                  Low point
                </span>
              </div>
            </CardHeader>
            <CardContent className="h-[280px] sm:h-[420px]">
              <ForecastChart
                days={days}
                currencySymbol={sym}
                bufferThreshold={bufferThreshold}
              />
            </CardContent>
            {/* Simulate shortcut */}
            <div className="px-6 pb-4">
              <Link href="/dashboard/simulator">
                <Button variant="outline" size="sm" className="w-full gap-2 text-xs text-chart-2 border-chart-2/20 hover:bg-chart-2/10 hover:border-chart-2/40">
                  <FlaskConical className="h-3.5 w-3.5" />
                  Simulate a change
                  <ArrowRight className="h-3 w-3 ml-auto" />
                </Button>
              </Link>
            </div>
          </Card>
        </StaggerItem>

        <StaggerItem className="lg:col-span-3">
          <Card data-tour="dashboard-alerts" className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
            <CardHeader>
              <CardTitle>What&apos;s Coming</CardTitle>
              <p className="text-xs text-muted-foreground">Actions tied to your forecast</p>
            </CardHeader>
            <CardContent className="space-y-3">
              {recentAlerts.length > 0 ? (
                recentAlerts.map((alert) => {
                  const Icon = alertIcons[alert.type] ?? Info;
                  const cta = getAlertCTA(alert);
                  return (
                    <div
                      key={alert.id}
                      className={`flex items-start gap-3 rounded-lg border-l-2 p-3 transition-colors ${alertStyles[alert.type]}`}
                    >
                      <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${alertIconColors[alert.type]}`} />
                      <div className="flex-1 space-y-1.5">
                        <p className="text-sm font-medium">
                          {getActionableText(alert)}
                        </p>
                        {cta && (
                          <Link href={cta.href}>
                            <Button variant="ghost" size="sm" className="h-6 px-2 text-[11px] gap-1 text-primary hover:text-primary">
                              {cta.label}
                              <ArrowRight className="h-3 w-3" />
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 space-y-2">
                  <CheckCircle2 className="h-8 w-8 mx-auto text-safe/40" />
                  <p className="text-sm text-muted-foreground">
                    All clear — no upcoming risks detected
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </StaggerItem>
      </div>

      {/* ── Quick Stats Row ── */}
      <StaggerItem>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-gradient-to-br from-safe/15 via-safe/5 to-transparent border-safe/20 transition-all duration-300 hover:shadow-lg hover:shadow-safe/5 hover:-translate-y-0.5">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Savings Rate</p>
                  <p className="text-2xl font-bold font-mono mt-1">
                    <AnimatedNumber value={savingsRate} decimals={1} suffix="%" />
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-safe/20 flex items-center justify-center">
                  <TrendingUp className="h-5 w-5 text-safe" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                <span className={savingsDelta >= 0 ? "text-safe" : "text-risk"}>
                  {savingsDelta >= 0 ? "↑" : "↓"} {Math.abs(savingsDelta)}%
                </span>{" "}
                vs last month
              </p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-chart-2/20 via-chart-2/8 to-transparent border-chart-2/20 transition-all duration-300 hover:shadow-lg hover:shadow-chart-2/5 hover:-translate-y-0.5">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Avg. Daily Spend
                  </p>
                  <p className="text-2xl font-bold font-mono mt-1">
                    {sym}<AnimatedNumber value={dailyAvgSpend} />
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-chart-2/20 flex items-center justify-center">
                  <ArrowDownRight className="h-5 w-5 text-chart-2" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                <span className={dailyDelta <= 0 ? "text-safe" : "text-risk"}>
                  {dailyDelta <= 0 ? "↓" : "↑"} {sym}{Math.abs(dailyDelta)}
                </span>{" "}
                vs last month
              </p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-chart-4/20 via-chart-4/8 to-transparent border-chart-4/20 transition-all duration-300 hover:shadow-lg hover:shadow-chart-4/5 hover:-translate-y-0.5">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Upcoming Bills</p>
                  <p className="text-2xl font-bold font-mono mt-1">
                    {sym}<AnimatedNumber value={recurringTotal} />
                    <span className="text-sm text-muted-foreground font-normal">
                      /mo
                    </span>
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-chart-4/20 flex items-center justify-center">
                  <CalendarClock className="h-5 w-5 text-chart-4" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {recurringCount} active subscriptions
              </p>
            </CardContent>
          </Card>

          <Link href="/dashboard/investments">
            <Card className="bg-gradient-to-br from-primary/20 via-primary/8 to-transparent border-primary/20 transition-all duration-300 hover:shadow-lg hover:shadow-primary/5 hover:-translate-y-0.5 h-full">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Portfolio</p>
                    <p className="text-2xl font-bold font-mono mt-1">
                      {sym}<AnimatedNumber value={portfolioSummary.totalCurrentValue} />
                    </p>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center">
                    <BarChart3 className="h-5 w-5 text-primary" />
                  </div>
                </div>
                <p className="text-xs mt-2">
                  {portfolioSummary.totalGainLoss >= 0 ? (
                    <span className="text-safe">+{sym}{portfolioSummary.totalGainLoss.toLocaleString()} ({portfolioSummary.totalGainLossPct.toFixed(1)}%)</span>
                  ) : (
                    <span className="text-risk">{sym}{portfolioSummary.totalGainLoss.toLocaleString()} ({portfolioSummary.totalGainLossPct.toFixed(1)}%)</span>
                  )}
                  <span className="text-muted-foreground"> returns</span>
                </p>
              </CardContent>
            </Card>
          </Link>
        </div>
      </StaggerItem>

      {/* Financial Health Score */}
      <StaggerItem>
        <HealthScoreCard breakdown={healthBreakdown} />
      </StaggerItem>

      {/* Month / Year Review */}
      <StaggerItem>
        <ReviewTrigger />
      </StaggerItem>

      {/* Recommended Salary Split */}
      <StaggerItem>
        <SalarySplitCard />
      </StaggerItem>
    </StaggerContainer>
  );
}
