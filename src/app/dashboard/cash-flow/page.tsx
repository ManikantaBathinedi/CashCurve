"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AnimatedNumber } from "@/components/animated-number";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import { MonthlyBarChart } from "@/components/charts/monthly-bar-chart";
import { AddTransactionDialog } from "@/components/add-transaction-dialog";
import { EditTransactionDialog } from "@/components/edit-transaction-dialog";
import { CsvImportDialog } from "@/components/csv-import-dialog";
import { RecurringTemplatesDialog } from "@/components/recurring-templates-dialog";
import { ConfirmDeleteDialog, useConfirmDelete } from "@/components/confirm-delete-dialog";
import { ChartTimeRange, useTimeRange } from "@/components/chart-time-range";
import { FinancialCalendar } from "@/components/financial-calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useData } from "@/lib/store";
import type { Transaction } from "@/lib/types";
import {
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Wallet,
  Receipt,
  Scale,
  Search,
  Pencil,
  Trash2,
  List,
  CalendarDays,
} from "lucide-react";

export default function CashFlowPage() {
  const {
    currentMonthIncome,
    currentMonthExpenses,
    currentMonthNet,
    lastMonthIncome,
    lastMonthExpenses,
    savingsRate,
    monthlySnapshots,
    currentMonthTransactions,
    transactions,
    deleteTransaction,
    recurringTemplates,
    currency,
  } = useData();

  const sym = currency.symbol;

  const incomeDelta = currentMonthIncome - lastMonthIncome;
  const expenseDelta = currentMonthExpenses - lastMonthExpenses;

  const { range, setRange, sliceByRange } = useTimeRange("6M");

  const chartData = sliceByRange(monthlySnapshots).map((s) => ({
    month: s.label,
    income: s.income,
    expenses: s.expenses,
  }));

  // View mode & Search & filter
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"all" | "income" | "expense">("all");
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const { state: delState, confirmDelete, close: closeDelete } = useConfirmDelete();
  const [visibleCount, setVisibleCount] = useState(50);

  const allFilteredTx = transactions
    .filter((tx) => {
      if (filterType === "income" && tx.amount <= 0) return false;
      if (filterType === "expense" && tx.amount >= 0) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          tx.description.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  const filteredTx = allFilteredTx.slice(0, visibleCount);

  const recentFlows = currentMonthTransactions.slice(0, 8);

  return (
    <StaggerContainer className="space-y-8">
      <StaggerItem>
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Cash Flow</h1>
            <p className="text-muted-foreground mt-1">
              Income vs. expenses over time — see where your money flows.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <CsvImportDialog />
            <RecurringTemplatesDialog />
            <AddTransactionDialog />
          </div>
        </div>
      </StaggerItem>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StaggerItem>
          <Card className="relative overflow-hidden border-t-2 border-t-safe/60 bg-gradient-to-br from-safe/20 to-transparent transition-all duration-300 hover:shadow-lg hover:shadow-safe/5 hover:-translate-y-0.5">
            <div className="absolute top-0 right-0 h-24 w-24 bg-safe/20 rounded-full -translate-y-8 translate-x-8" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Income
              </CardTitle>
              <Wallet className="h-4 w-4 text-safe" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-safe">
                {sym}<AnimatedNumber value={currentMonthIncome} />
              </div>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                {incomeDelta >= 0 ? (
                  <ArrowUpRight className="h-3 w-3 text-safe" />
                ) : (
                  <ArrowDownRight className="h-3 w-3 text-risk" />
                )}
                <span className={incomeDelta >= 0 ? "text-safe" : "text-risk"}>
                  {incomeDelta >= 0 ? "+" : "-"}{sym}{Math.abs(incomeDelta).toLocaleString()}
                </span>{" "}
                vs last month
              </p>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="relative overflow-hidden border-t-2 border-t-chart-2/60 bg-gradient-to-br from-chart-2/20 to-transparent transition-all duration-300 hover:shadow-lg hover:shadow-chart-2/5 hover:-translate-y-0.5">
            <div className="absolute top-0 right-0 h-24 w-24 bg-chart-2/20 rounded-full -translate-y-8 translate-x-8" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Expenses
              </CardTitle>
              <Receipt className="h-4 w-4 text-chart-2" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl sm:text-3xl font-bold font-mono text-chart-2">
                {sym}<AnimatedNumber value={currentMonthExpenses} />
              </div>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                {expenseDelta <= 0 ? (
                  <ArrowDownRight className="h-3 w-3 text-safe" />
                ) : (
                  <ArrowUpRight className="h-3 w-3 text-risk" />
                )}
                <span className={expenseDelta <= 0 ? "text-safe" : "text-risk"}>
                  {expenseDelta <= 0 ? "-" : "+"}{sym}{Math.abs(expenseDelta).toLocaleString()}
                </span>{" "}
                vs last month
              </p>
            </CardContent>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="relative overflow-hidden bg-gradient-to-br from-safe/25 via-safe/12 to-transparent border-safe/20 transition-all duration-300 hover:shadow-lg hover:shadow-safe/5 hover:-translate-y-0.5">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Net Surplus
              </CardTitle>
              <div className="h-8 w-8 rounded-full bg-safe/20 flex items-center justify-center">
                <Scale className="h-4 w-4 text-safe" />
              </div>
            </CardHeader>
            <CardContent>
              <div className={`text-2xl sm:text-3xl font-bold font-mono ${currentMonthNet >= 0 ? "text-safe" : "text-risk"}`}>
                {currentMonthNet >= 0 ? "+" : "-"}{sym}<AnimatedNumber value={Math.abs(currentMonthNet)} />
              </div>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                <TrendingUp className="h-3 w-3 text-safe" />
                {savingsRate.toFixed(1)}% savings rate
              </p>
            </CardContent>
          </Card>
        </StaggerItem>
      </div>

      {/* Chart */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle>Monthly Cash Flow</CardTitle>
            <div className="flex flex-wrap items-center gap-3">
              <ChartTimeRange value={range} onChange={setRange} />
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-safe" />
                  Income
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-chart-2" />
                  Expenses
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="h-[250px] sm:h-[400px]">
            <MonthlyBarChart data={chartData} currencySymbol={sym} />
          </CardContent>
        </Card>
      </StaggerItem>

      {/* All Transactions (searchable) */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <CardTitle>All Transactions</CardTitle>
              <div className="flex rounded-lg border border-border/50 bg-muted/30 p-0.5 gap-0.5" role="group" aria-label="View mode">
                {(["list", "calendar"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode)}
                    aria-pressed={viewMode === mode}
                    className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                      viewMode === mode
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {mode === "list" ? <List className="h-3 w-3" /> : <CalendarDays className="h-3 w-3" />}
                    {mode === "list" ? "List" : "Calendar"}
                  </button>
                ))}
              </div>
            </div>
            {viewMode === "list" && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-8 w-full sm:w-44 pl-8 text-xs"
                    aria-label="Search transactions"
                  />
                </div>
                <div className="flex rounded-lg border border-border/50 bg-muted/30 p-0.5 gap-0.5" role="group" aria-label="Filter transactions">
                  {(["all", "income", "expense"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setFilterType(t)}
                      aria-pressed={filterType === t}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                        filterType === t
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {t === "all" ? "All" : t === "income" ? "Income" : "Expenses"}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {viewMode === "calendar" ? (
              <FinancialCalendar
                transactions={transactions}
                recurringTemplates={recurringTemplates}
                currencySymbol={sym}
              />
            ) : (
            <div className="space-y-1 max-h-[280px] sm:max-h-[480px] overflow-y-auto">
              {filteredTx.length > 0 ? (
                filteredTx.map((tx) => {
                  const isIncome = tx.amount > 0;
                  return (
                    <div
                      key={tx.id}
                      className="group flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-accent"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-8 w-8 rounded-full flex items-center justify-center ${
                            isIncome
                              ? "bg-safe/15 text-safe"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {isIncome ? (
                            <ArrowDownRight className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-medium">{tx.description}</p>
                          <p className="text-xs text-muted-foreground">
                            {tx.category} • {new Date(tx.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm font-mono font-medium ${
                            isIncome ? "text-safe" : ""
                          }`}
                        >
                          {tx.amount > 0 ? "+" : ""}{sym}
                          {Math.abs(tx.amount).toLocaleString()}
                        </span>
                        <div className="flex items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 sm:h-7 sm:w-7 text-muted-foreground hover:text-foreground"
                            onClick={() => setEditingTx(tx)}
                            aria-label="Edit transaction"
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 sm:h-7 sm:w-7 text-muted-foreground hover:text-risk"
                            onClick={() => confirmDelete("Delete Transaction", `Delete "${tx.description}" (${sym}${Math.abs(tx.amount).toLocaleString()})? This cannot be undone.`, () => deleteTransaction(tx.id))}
                            aria-label="Delete transaction"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-muted-foreground text-center py-8">
                  {search ? "No matching transactions." : "No transactions yet."}
                </p>
              )}
              {allFilteredTx.length > visibleCount && (
                <button
                  onClick={() => setVisibleCount((c) => c + 50)}
                  className="w-full text-center text-sm font-medium text-chart-2 hover:text-chart-2/80 py-3 transition-colors"
                >
                  Show more ({allFilteredTx.length - visibleCount} remaining)
                </button>
              )}
              {allFilteredTx.length > 0 && (
                <p className="text-xs text-muted-foreground text-center pt-1">
                  Showing {Math.min(visibleCount, allFilteredTx.length)} of {allFilteredTx.length} transactions
                </p>
              )}
            </div>
            )}
          </CardContent>
        </Card>
      </StaggerItem>

      {editingTx && (
        <EditTransactionDialog
          transaction={editingTx}
          open={!!editingTx}
          onOpenChange={(open) => { if (!open) setEditingTx(null); }}
        />
      )}

      <ConfirmDeleteDialog state={delState} onClose={closeDelete} />
    </StaggerContainer>
  );
}
