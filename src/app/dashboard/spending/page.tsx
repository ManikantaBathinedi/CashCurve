"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AnimatedNumber } from "@/components/animated-number";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import {
  SpendingDonutChart,
  SpendingLegend,
} from "@/components/charts/spending-donut-chart";
import { SpendingTrendChart } from "@/components/charts/spending-trend-chart";
import { AddTransactionDialog } from "@/components/add-transaction-dialog";
import { ConfirmDeleteDialog, useConfirmDelete } from "@/components/confirm-delete-dialog";
import { ChartTimeRange, useTimeRange } from "@/components/chart-time-range";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useData } from "@/lib/store";
import { EXPENSE_CATEGORIES } from "@/lib/types";
import {
  ShoppingCart,
  TrendingDown,
  ArrowDownRight,
  ArrowUpRight,
  AlertTriangle,
  Plus,
  X,
  Info,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export default function SpendingPage() {
  const {
    currentMonthExpenses,
    lastMonthExpenses,
    dailyAvgSpend,
    lastMonthDailyAvgSpend,
    categoryBreakdown,
    currentMonthTransactions,
    transactions,
    monthlySnapshots,
    budgets,
    setBudget,
    removeBudget,
    currency,
  } = useData();

  const sym = currency.symbol;
  const { state: delState, confirmDelete, close: closeDelete } = useConfirmDelete();

  // Budget form state
  const [budgetCat, setBudgetCat] = useState(EXPENSE_CATEGORIES[0]);
  const [budgetAmount, setBudgetAmount] = useState("");

  const expenseDeltaPct =
    lastMonthExpenses > 0
      ? Math.round(((currentMonthExpenses - lastMonthExpenses) / lastMonthExpenses) * 100)
      : 0;
  const dailyDelta = dailyAvgSpend - lastMonthDailyAvgSpend;

  const topCategory = categoryBreakdown[0];
  const anomalyCount = currentMonthTransactions.filter((t) => t.flag).length;

  // Compute category averages from past months for anomaly context
  const categoryAvgs = new Map<string, number>();
  const pastExpenses = transactions.filter((t) => {
    const txDate = new Date(t.date);
    const now = new Date();
    return t.amount < 0 && t.category !== "Transfer" && (txDate.getMonth() !== now.getMonth() || txDate.getFullYear() !== now.getFullYear());
  });
  const catMonthTotals = new Map<string, Map<string, number>>();
  for (const tx of pastExpenses) {
    const d = new Date(tx.date);
    const mk = `${d.getFullYear()}-${d.getMonth()}`;
    if (!catMonthTotals.has(tx.category)) catMonthTotals.set(tx.category, new Map());
    const monthMap = catMonthTotals.get(tx.category)!;
    monthMap.set(mk, (monthMap.get(mk) ?? 0) + Math.abs(tx.amount));
  }
  catMonthTotals.forEach((monthMap, cat) => {
    const total = Array.from(monthMap.values()).reduce((s, v) => s + v, 0);
    categoryAvgs.set(cat, Math.round(total / monthMap.size));
  });

  const donutData = categoryBreakdown.map((c) => ({
    name: c.name,
    value: c.value,
    color: c.color,
  }));

  const recentExpenses = currentMonthTransactions
    .filter((t) => t.amount < 0)
    .slice(0, 6);

  const { range, setRange, sliceByRange } = useTimeRange("6M");

  // Build spending trend data per-month for top categories
  const filteredSnapshots = sliceByRange(monthlySnapshots);
  const trendData = filteredSnapshots.map((snap) => {
    const monthTx = transactions.filter((t) => {
      const d = new Date(t.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return key === snap.month && t.amount < 0 && t.category !== "Transfer";
    });
    const row: { month: string; [cat: string]: string | number } = { month: snap.label };
    for (const tx of monthTx) {
      const cat = tx.category.toLowerCase().replace(/ & /g, "_").replace(/ /g, "_");
      row[cat] = ((row[cat] as number) || 0) + Math.abs(tx.amount);
    }
    return row;
  });
  const hasTrendData = trendData.some((d) => Object.keys(d).length > 1);

  const CATEGORY_COLORS: Record<string, string> = {
    housing: "oklch(0.488 0.243 264.376)",
    food_dining: "oklch(0.765 0.177 163.223)",
    transport: "oklch(0.769 0.188 70.08)",
    shopping: "oklch(0.627 0.265 303.9)",
    subscriptions: "oklch(0.645 0.246 16.439)",
    utilities: "oklch(0.556 0.15 200)",
    healthcare: "oklch(0.7 0.15 340)",
    entertainment: "oklch(0.65 0.2 30)",
  };

  const trendLines = categoryBreakdown.slice(0, 4).map((c) => {
    const key = c.name.toLowerCase().replace(/ & /g, "_").replace(/ /g, "_");
    return { key, color: CATEGORY_COLORS[key] || "oklch(0.556 0 0)", name: c.name };
  });

  return (
    <StaggerContainer className="space-y-8">
      <StaggerItem>
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Spending</h1>
            <p className="text-muted-foreground mt-1">
              Breakdown of where your money goes, with anomaly detection.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {anomalyCount > 0 && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <Badge
                      variant="outline"
                      className="hidden sm:flex gap-1.5 border-caution/30 bg-caution/15 text-caution px-3 py-1 cursor-help"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {anomalyCount} anomal{anomalyCount === 1 ? "y" : "ies"} detected
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-[260px] text-center">
                    Transactions flagged as significantly higher than your usual spending in that category.
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            <AddTransactionDialog />
          </div>
        </div>
      </StaggerItem>

      {/* Anomaly explanation */}
      {anomalyCount > 0 && (
        <StaggerItem>
          <div className="flex items-start gap-3 rounded-xl border border-caution/20 bg-caution/15 px-4 py-3">
            <Info className="h-4 w-4 text-caution shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-caution">
                {anomalyCount} unusual transaction{anomalyCount !== 1 ? "s" : ""} this month
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                CashCurve flags transactions that are significantly higher than your average spend in that category. Look for the <span className="text-caution font-medium">Unusual</span> badge below.
              </p>
            </div>
          </div>
        </StaggerItem>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StaggerItem>
          <Card className="relative overflow-hidden border-t-2 border-t-chart-2/60 bg-gradient-to-br from-chart-2/20 to-transparent transition-all duration-300 hover:shadow-lg hover:shadow-chart-2/5 hover:-translate-y-0.5">
            <div className="absolute top-0 right-0 h-24 w-24 bg-chart-2/20 rounded-full -translate-y-8 translate-x-8" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Spent
              </CardTitle>
              <ShoppingCart className="h-4 w-4 text-chart-2" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl sm:text-3xl font-bold font-mono">
                {sym}<AnimatedNumber value={currentMonthExpenses} />
              </div>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                {expenseDeltaPct <= 0 ? (
                  <ArrowDownRight className="h-3 w-3 text-safe" />
                ) : (
                  <ArrowUpRight className="h-3 w-3 text-risk" />
                )}
                <span className={expenseDeltaPct <= 0 ? "text-safe" : "text-risk"}>
                  {expenseDeltaPct}%
                </span>{" "}
                vs last month
              </p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem>
          <Card className="relative overflow-hidden border-t-2 border-t-safe/60 bg-gradient-to-br from-safe/20 to-transparent transition-all duration-300 hover:shadow-lg hover:shadow-safe/5 hover:-translate-y-0.5">
            <div className="absolute top-0 right-0 h-24 w-24 bg-safe/20 rounded-full -translate-y-8 translate-x-8" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Daily Average
              </CardTitle>
              <TrendingDown className="h-4 w-4 text-safe" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl sm:text-3xl font-bold font-mono">
                {sym}<AnimatedNumber value={dailyAvgSpend} />
              </div>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                {dailyDelta <= 0 ? (
                  <ArrowDownRight className="h-3 w-3 text-safe" />
                ) : (
                  <ArrowUpRight className="h-3 w-3 text-risk" />
                )}
                <span className={dailyDelta <= 0 ? "text-safe" : "text-risk"}>
                  {dailyDelta <= 0 ? "-" : "+"}{sym}{Math.abs(dailyDelta)}
                </span>{" "}
                vs last month
              </p>
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem>
          <Card className="relative overflow-hidden border-t-2 border-t-caution/60 bg-gradient-to-br from-caution/20 to-transparent transition-all duration-300 hover:shadow-lg hover:shadow-caution/5 hover:-translate-y-0.5">
            <div className="absolute top-0 right-0 h-24 w-24 bg-caution/20 rounded-full -translate-y-8 translate-x-8" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Largest Category
              </CardTitle>
              <ArrowUpRight className="h-4 w-4 text-caution" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl sm:text-3xl font-bold font-mono">
                {topCategory?.name ?? "—"}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {topCategory ? (
                  <>
                    <span className="font-mono">{sym}{topCategory.value.toLocaleString()}</span> — {topCategory.pct}% of total
                  </>
                ) : (
                  "No expenses yet"
                )}
              </p>
            </CardContent>
          </Card>
        </StaggerItem>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-5">
        <StaggerItem className="lg:col-span-2">
          <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
            <CardHeader>
              <CardTitle>By Category</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[220px]">
                <SpendingDonutChart data={donutData} currencySymbol={sym} />
              </div>
              <div className="mt-4">
                <SpendingLegend data={donutData} currencySymbol={sym} />
              </div>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem className="lg:col-span-3">
          <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle>Trends</CardTitle>
              <ChartTimeRange value={range} onChange={setRange} />
            </CardHeader>
            <CardContent className="h-[280px] sm:h-[420px]">
              {hasTrendData ? (
                <SpendingTrendChart data={trendData} lines={trendLines} currencySymbol={sym} />
              ) : (
                <div className="flex items-center justify-center h-full">
                  <p className="text-sm text-muted-foreground text-center">
                    Trends will appear after you have expenses across multiple months.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </StaggerItem>
      </div>

      {/* Budgets */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Monthly Budgets</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Existing budgets */}
            {Object.keys(budgets).length > 0 ? (
              <div className="space-y-3">
                {Object.entries(budgets).map(([cat, limit]) => {
                  const spent = categoryBreakdown.find((c) => c.name === cat)?.value ?? 0;
                  const pct = limit > 0 ? Math.min(Math.round((spent / limit) * 100), 100) : 0;
                  const over = spent > limit;
                  return (
                    <div key={cat}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm font-medium">{cat}</span>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-mono ${over ? "text-risk" : "text-muted-foreground"}`}>
                            {sym}{spent.toLocaleString()} / {sym}{limit.toLocaleString()}
                          </span>
                          <button
                            onClick={() => confirmDelete("Remove Budget", `Remove the monthly budget for "${cat}"?`, () => removeBudget(cat))}
                            className="p-0.5 rounded hover:bg-risk/10 text-muted-foreground hover:text-risk transition-colors"
                            aria-label={`Remove budget for ${cat}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            over ? "bg-risk" : pct > 80 ? "bg-caution" : "bg-safe"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {over && (
                        <p className="text-[11px] text-risk mt-1">
                          Over budget by {sym}{(spent - limit).toLocaleString()}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                No budgets set yet. Add one below.
              </p>
            )}

            {/* Add budget form */}
            <div className="flex flex-col sm:flex-row sm:items-end gap-2 pt-2 border-t border-border/50">
              <div className="flex-1 space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Category</label>
                <select
                  value={budgetCat}
                  onChange={(e) => setBudgetCat(e.target.value as typeof budgetCat)}
                  className="flex h-8 w-full rounded-md border border-input bg-popover text-popover-foreground px-2 py-1 text-xs shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {EXPENSE_CATEGORIES.filter((c) => !budgets[c]).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="w-full sm:w-28 space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Limit ({sym})</label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="500"
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <Button
                size="sm"
                className="h-8 gap-1"
                onClick={() => {
                  const num = parseFloat(budgetAmount);
                  if (num > 0) {
                    setBudget(budgetCat, num);
                    setBudgetAmount("");
                  }
                }}
                disabled={!budgetAmount || parseFloat(budgetAmount) <= 0}
              >
                <Plus className="h-3 w-3" /> Add
              </Button>
            </div>
          </CardContent>
        </Card>
      </StaggerItem>

      {/* Transactions */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader>
            <CardTitle>Recent Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {recentExpenses.length > 0 ? (
                recentExpenses.map((tx) => (
                  <div
                    key={tx.id}
                    className={`flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-accent ${
                      tx.flag ? "border-l-2 border-l-caution bg-caution/15" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                        <ShoppingCart className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium">{tx.description}</p>
                          {tx.flag && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-caution/30 text-caution cursor-help">
                                    Unusual
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-[220px] text-center">
                                  {categoryAvgs.has(tx.category)
                                    ? `This is higher than your avg ${sym}${categoryAvgs.get(tx.category)!.toLocaleString()} for ${tx.category}`
                                    : `This transaction is unusually high for ${tx.category}`}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {tx.category} • {new Date(tx.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-mono font-medium">
                      -{sym}{Math.abs(tx.amount).toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No expenses this month yet.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </StaggerItem>

      <ConfirmDeleteDialog state={delState} onClose={closeDelete} />
    </StaggerContainer>
  );
}
