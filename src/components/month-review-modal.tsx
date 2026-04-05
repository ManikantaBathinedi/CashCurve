"use client";

import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useData } from "@/lib/store";
import {
  generateMonthReview,
  generateYearReview,
  getAvailablePeriods,
  type MonthReview,
} from "@/lib/review";
import {
  CalendarDays,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  BarChart3,
  Receipt,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Star,
} from "lucide-react";

export function MonthReviewModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { transactions, currency } = useData();
  const sym = currency.symbol;

  const periods = useMemo(() => getAvailablePeriods(transactions), [transactions]);
  const [selectedIdx, setSelectedIdx] = useState(0);

  const selected = periods[selectedIdx];

  const review: MonthReview | null = useMemo(() => {
    if (!selected) return null;

    if (selected.type === "month") {
      const [y, m] = selected.key.split("-").map(Number);
      // Get prev month transactions
      const prevMonth = m === 1 ? 12 : m - 1;
      const prevYear = m === 1 ? y - 1 : y;
      const prevStart = new Date(prevYear, prevMonth - 1, 1);
      const prevEnd = new Date(prevYear, prevMonth, 0, 23, 59, 59);
      const prevTxs = transactions.filter((t) => {
        const d = new Date(t.date);
        return d >= prevStart && d <= prevEnd;
      });
      return generateMonthReview(transactions, y, m - 1, prevTxs);
    } else {
      const y = parseInt(selected.key);
      const prevStart = new Date(y - 1, 0, 1);
      const prevEnd = new Date(y - 1, 11, 31, 23, 59, 59);
      const prevTxs = transactions.filter((t) => {
        const d = new Date(t.date);
        return d >= prevStart && d <= prevEnd;
      });
      return generateYearReview(transactions, y, prevTxs);
    }
  }, [selected, transactions]);

  if (periods.length === 0 || !review) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Financial Review</DialogTitle>
            <DialogDescription>No transaction data available for review yet.</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }

  const isPositive = review.netSavings >= 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${isPositive ? "bg-safe/15" : "bg-risk/15"}`}>
                <Star className={`h-4 w-4 ${isPositive ? "text-safe" : "text-risk"}`} />
              </div>
              <div>
                <DialogTitle>{review.period} Review</DialogTitle>
                <DialogDescription>{review.transactionCount} transactions</DialogDescription>
              </div>
            </div>
          </div>

          {/* Period navigator */}
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              onClick={() => setSelectedIdx((i) => Math.min(i + 1, periods.length - 1))}
              disabled={selectedIdx >= periods.length - 1}
              className="h-7 w-7 rounded-md flex items-center justify-center hover:bg-accent disabled:opacity-30 transition-colors"
              aria-label="Previous period"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <select
              value={selectedIdx}
              onChange={(e) => setSelectedIdx(Number(e.target.value))}
              className="text-sm font-medium bg-transparent border border-border/50 rounded-md px-3 py-1 text-center"
            >
              {periods.map((p, i) => (
                <option key={p.key} value={i}>{p.label}</option>
              ))}
            </select>
            <button
              onClick={() => setSelectedIdx((i) => Math.max(i - 1, 0))}
              disabled={selectedIdx <= 0}
              className="h-7 w-7 rounded-md flex items-center justify-center hover:bg-accent disabled:opacity-30 transition-colors"
              aria-label="Next period"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-safe/10 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <ArrowDownRight className="h-3 w-3 text-safe" />
                <span className="text-[10px] text-muted-foreground font-medium">Income</span>
              </div>
              <p className="text-sm font-mono font-semibold text-safe">{sym}{review.totalIncome.toLocaleString()}</p>
              {review.incomeVsPrev !== 0 && (
                <p className={`text-[10px] mt-0.5 ${review.incomeVsPrev >= 0 ? "text-safe" : "text-risk"}`}>
                  {review.incomeVsPrev >= 0 ? "+" : ""}{sym}{review.incomeVsPrev.toLocaleString()} vs prev
                </p>
              )}
            </div>
            <div className="rounded-lg bg-chart-2/10 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <ArrowUpRight className="h-3 w-3 text-chart-2" />
                <span className="text-[10px] text-muted-foreground font-medium">Expenses</span>
              </div>
              <p className="text-sm font-mono font-semibold text-chart-2">{sym}{review.totalExpenses.toLocaleString()}</p>
              {review.expensesVsPrev !== 0 && (
                <p className={`text-[10px] mt-0.5 ${review.expensesVsPrev <= 0 ? "text-safe" : "text-risk"}`}>
                  {review.expensesVsPrev <= 0 ? "" : "+"}{sym}{review.expensesVsPrev.toLocaleString()} vs prev
                </p>
              )}
            </div>
            <div className="rounded-lg bg-primary/10 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Wallet className="h-3 w-3 text-primary" />
                <span className="text-[10px] text-muted-foreground font-medium">Net Savings</span>
              </div>
              <p className={`text-sm font-mono font-semibold ${isPositive ? "text-safe" : "text-risk"}`}>
                {isPositive ? "+" : "-"}{sym}{Math.abs(review.netSavings).toLocaleString()}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{review.savingsRatePct.toFixed(0)}% savings rate</p>
            </div>
            <div className="rounded-lg bg-muted/50 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <BarChart3 className="h-3 w-3 text-muted-foreground" />
                <span className="text-[10px] text-muted-foreground font-medium">Daily Avg Spend</span>
              </div>
              <p className="text-sm font-mono font-semibold">{sym}{review.avgDailySpend.toFixed(0)}</p>
            </div>
          </div>

          {/* Highlights */}
          {review.highlights.length > 0 && (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span className="text-xs font-semibold text-primary">Key Takeaways</span>
              </div>
              {review.highlights.map((h, i) => (
                <p key={i} className="text-xs text-muted-foreground leading-relaxed flex items-start gap-2">
                  <Lightbulb className="h-3 w-3 text-chart-2 mt-0.5 shrink-0" />
                  {h}
                </p>
              ))}
            </div>
          )}

          {/* Top Categories */}
          {review.topCategories.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Top Spending Categories</p>
              <div className="space-y-2">
                {review.topCategories.map((cat) => (
                  <div key={cat.name} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-medium">{cat.name}</span>
                        <span className="text-xs font-mono text-muted-foreground">{sym}{cat.amount.toLocaleString()}</span>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-chart-2 rounded-full transition-all"
                          style={{ width: `${Math.min(cat.pct, 100)}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-[10px] text-muted-foreground w-8 text-right">{cat.pct.toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Monthly Trend (year view) */}
          {review.monthlyTrend.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Monthly Trend</p>
              <div className="flex items-end gap-1 h-24">
                {review.monthlyTrend.map((m) => {
                  const maxVal = Math.max(...review.monthlyTrend.map((t) => Math.max(t.income, t.expenses)), 1);
                  return (
                    <div key={m.label} className="flex-1 flex flex-col items-center gap-0.5" title={`${m.label}: ${sym}${m.income.toLocaleString()} in / ${sym}${m.expenses.toLocaleString()} out`}>
                      <div className="flex gap-px w-full justify-center" style={{ height: "72px" }}>
                        <div
                          className="w-2 bg-safe/60 rounded-t-sm self-end"
                          style={{ height: `${(m.income / maxVal) * 100}%` }}
                        />
                        <div
                          className="w-2 bg-chart-2/60 rounded-t-sm self-end"
                          style={{ height: `${(m.expenses / maxVal) * 100}%` }}
                        />
                      </div>
                      <span className="text-[8px] text-muted-foreground">{m.label}</span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-center gap-4 mt-1">
                <span className="flex items-center gap-1 text-[9px] text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-safe/60" /> Income
                </span>
                <span className="flex items-center gap-1 text-[9px] text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-chart-2/60" /> Expenses
                </span>
              </div>
            </div>
          )}

          {/* Largest Transactions */}
          <div className="grid grid-cols-2 gap-3">
            {review.largestExpense && (
              <div className="rounded-lg bg-risk/5 border border-risk/10 p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <Receipt className="h-3 w-3 text-risk" />
                  <span className="text-[10px] text-muted-foreground font-medium">Biggest Expense</span>
                </div>
                <p className="text-xs font-medium truncate">{review.largestExpense.description}</p>
                <p className="text-sm font-mono font-semibold text-risk">{sym}{review.largestExpense.amount.toLocaleString()}</p>
              </div>
            )}
            {review.largestIncome && (
              <div className="rounded-lg bg-safe/5 border border-safe/10 p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <TrendingUp className="h-3 w-3 text-safe" />
                  <span className="text-[10px] text-muted-foreground font-medium">Biggest Income</span>
                </div>
                <p className="text-xs font-medium truncate">{review.largestIncome.description}</p>
                <p className="text-sm font-mono font-semibold text-safe">{sym}{review.largestIncome.amount.toLocaleString()}</p>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
