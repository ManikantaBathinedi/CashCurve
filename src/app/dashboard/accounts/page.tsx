"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AnimatedNumber } from "@/components/animated-number";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import { NetWorthChart } from "@/components/charts/net-worth-chart";
import { ManageAccountsDialog } from "@/components/manage-accounts-dialog";
import { ChartTimeRange, useTimeRange } from "@/components/chart-time-range";
import { useData } from "@/lib/store";
import {
  Landmark,
  PiggyBank,
  CreditCard,
  TrendingUp,
  Wallet,
  ArrowUpRight,
  TrendingDown,
  Banknote,
  LineChart,
  ChevronDown,
} from "lucide-react";

const accountIcons: Record<string, typeof Wallet> = {
  checking: Wallet,
  savings: PiggyBank,
  credit: CreditCard,
  investment: LineChart,
  loan: Landmark,
  cash: Banknote,
};

const accountColors: Record<string, { border: string; bg: string; text: string; shadow: string; orb: string; cardBg: string }> = {
  checking: {
    border: "border-t-chart-2/60", bg: "bg-chart-2/25", text: "text-chart-2",
    shadow: "hover:shadow-chart-2/10", orb: "bg-chart-2/20", cardBg: "bg-gradient-to-br from-chart-2/20 to-transparent",
  },
  savings: {
    border: "border-t-safe/60", bg: "bg-safe/25", text: "text-safe",
    shadow: "hover:shadow-safe/10", orb: "bg-safe/20", cardBg: "bg-gradient-to-br from-safe/20 to-transparent",
  },
  credit: {
    border: "border-t-risk/60", bg: "bg-risk/25", text: "text-risk",
    shadow: "hover:shadow-risk/10", orb: "bg-risk/20", cardBg: "bg-gradient-to-br from-risk/20 to-transparent",
  },
  investment: {
    border: "border-t-chart-4/60", bg: "bg-chart-4/25", text: "text-chart-4",
    shadow: "hover:shadow-chart-4/10", orb: "bg-chart-4/20", cardBg: "bg-gradient-to-br from-chart-4/20 to-transparent",
  },
  loan: {
    border: "border-t-caution/60", bg: "bg-caution/25", text: "text-caution",
    shadow: "hover:shadow-caution/10", orb: "bg-caution/20", cardBg: "bg-gradient-to-br from-caution/20 to-transparent",
  },
  cash: {
    border: "border-t-safe/60", bg: "bg-safe/25", text: "text-safe",
    shadow: "hover:shadow-safe/10", orb: "bg-safe/20", cardBg: "bg-gradient-to-br from-safe/20 to-transparent",
  },
};

export default function AccountsPage() {
  const { accounts: allAccounts, totalNetWorth, currentMonthNet, monthlySnapshots, currency, portfolioSummary, liquidBalance } = useData();

  // Hide loan-type accounts — they're managed in the Loans page
  const accounts = allAccounts.filter((a) => a.type !== "loan");
  const [showBreakdown, setShowBreakdown] = useState(false);
  const investmentTotal = portfolioSummary.totalCurrentValue;

  const sym = currency.symbol;
  const { range, setRange, sliceByRange } = useTimeRange("6M");
  const filteredSnapshots = sliceByRange(monthlySnapshots);

  const netWorthData = filteredSnapshots.map((s, i) => {
    const futureNet = filteredSnapshots.slice(i + 1).reduce((sum, m) => sum + m.net, 0);
    return { month: s.label, value: totalNetWorth - futureNet };
  });

  return (
    <StaggerContainer className="space-y-8">
      <StaggerItem>
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Accounts</h1>
            <p className="text-muted-foreground mt-1">
              Connected accounts and manual entries.
            </p>
          </div>
          <ManageAccountsDialog />
        </div>
      </StaggerItem>

      {/* Net Worth Banner */}
      <StaggerItem>
        <Card className="bg-gradient-to-r from-chart-2/25 via-safe/12 to-transparent border-chart-2/20 transition-all duration-300 hover:shadow-lg">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm text-muted-foreground">Total Net Worth</p>
                  <button
                    onClick={() => setShowBreakdown((v) => !v)}
                    className="text-muted-foreground/60 hover:text-foreground transition-colors"
                    aria-label="Toggle net worth breakdown"
                  >
                    <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${showBreakdown ? "rotate-180" : ""}`} />
                  </button>
                </div>
                <p className={`text-3xl sm:text-4xl font-bold font-mono mt-1 ${totalNetWorth >= 0 ? "" : "text-risk"}`}>
                  {totalNetWorth < 0 ? "-" : ""}{sym}<AnimatedNumber value={Math.abs(totalNetWorth)} />
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className={`h-10 w-10 rounded-full ${currentMonthNet >= 0 ? "bg-safe/20" : "bg-risk/20"} flex items-center justify-center`}>
                  {currentMonthNet >= 0 ? (
                    <TrendingUp className="h-5 w-5 text-safe" />
                  ) : (
                    <TrendingDown className="h-5 w-5 text-risk" />
                  )}
                </div>
                <div>
                  <p className={`text-sm font-medium flex items-center gap-1 ${currentMonthNet >= 0 ? "text-safe" : "text-risk"}`}>
                    <ArrowUpRight className={`h-3.5 w-3.5 ${currentMonthNet < 0 ? "rotate-90" : ""}`} />
                    {currentMonthNet >= 0 ? "+" : ""}{sym}{currentMonthNet.toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground">this month</p>
                </div>
              </div>
            </div>

            {/* Breakdown */}
            {showBreakdown && (() => {
              const liquidAccounts = allAccounts.filter((a) => a.type !== "loan");
              const liabilityAccounts = allAccounts.filter((a) => a.type === "loan");
              return (
              <div className="mt-4 pt-4 border-t border-foreground/10 space-y-1.5">
                {/* Liquid accounts */}
                {liquidAccounts.map((a) => {
                  const Icon = accountIcons[a.type] ?? Wallet;
                  const typeLabel = a.type === "checking" ? "Salary Account" : a.type === "credit" ? "Credit Card" : a.type.charAt(0).toUpperCase() + a.type.slice(1);
                  return (
                    <div key={a.id} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{a.name}</span>
                        <span className="text-xs text-muted-foreground">({typeLabel})</span>
                      </div>
                      <span className={`font-mono font-medium ${a.balance < 0 ? "text-risk" : ""}`}>
                        {a.balance < 0 ? "-" : ""}{sym}{Math.abs(a.balance).toLocaleString()}
                      </span>
                    </div>
                  );
                })}

                {/* Liquid Net Worth subtotal */}
                <div className="flex items-center justify-between text-sm pt-2 border-t border-dashed border-foreground/10 font-medium">
                  <div className="flex items-center gap-1.5">
                    <span className="text-chart-2">💧</span>
                    <span>Liquid Net Worth</span>
                  </div>
                  <span className={`font-mono ${liquidBalance < 0 ? "text-risk" : "text-chart-2"}`}>
                    {liquidBalance < 0 ? "-" : ""}{sym}{Math.abs(liquidBalance).toLocaleString()}
                  </span>
                </div>

                {/* Liabilities */}
                {liabilityAccounts.length > 0 && (
                  <>
                    {liabilityAccounts.map((a) => {
                      const Icon = accountIcons[a.type] ?? Wallet;
                      return (
                        <div key={a.id} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                            <span>{a.name}</span>
                            <span className="text-xs text-muted-foreground">(Loan)</span>
                          </div>
                          <span className="font-mono font-medium text-risk">
                            -{sym}{Math.abs(a.balance).toLocaleString()}
                          </span>
                        </div>
                      );
                    })}
                  </>
                )}

                {/* Investments */}
                {investmentTotal > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <LineChart className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Investments & Assets</span>
                      <span className="text-xs text-muted-foreground">(Portfolio)</span>
                    </div>
                    <span className="font-mono font-medium">
                      {sym}{investmentTotal.toLocaleString()}
                    </span>
                  </div>
                )}

                {/* Total Net Worth */}
                <div className="flex items-center justify-between text-sm pt-2 border-t border-foreground/10 font-medium">
                  <span>Total Net Worth</span>
                  <span className={`font-mono ${totalNetWorth < 0 ? "text-risk" : ""}`}>
                    {totalNetWorth < 0 ? "-" : ""}{sym}{Math.abs(totalNetWorth).toLocaleString()}
                  </span>
                </div>
              </div>
              );
            })()}
          </CardContent>
        </Card>
      </StaggerItem>

      {/* Account Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {accounts.map((account) => {
          const colors = accountColors[account.type] ?? accountColors.checking;
          const Icon = accountIcons[account.type] ?? Wallet;
          return (
            <StaggerItem key={account.id}>
              <Card
                className={`relative overflow-hidden ${colors.border} border-t-2 ${colors.cardBg} transition-all duration-300 hover:shadow-lg ${colors.shadow} hover:-translate-y-0.5`}
              >
                <div className={`absolute top-0 right-0 h-24 w-24 ${colors.orb} rounded-full -translate-y-8 translate-x-8`} />
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`h-8 w-8 rounded-lg ${colors.bg} flex items-center justify-center`}
                    >
                      <Icon className={`h-4 w-4 ${colors.text}`} />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-medium">
                        {account.name}
                      </CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {account.institution}
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {account.type === "checking" ? "Salary Account" : account.type === "credit" ? "Credit Card" : account.type.charAt(0).toUpperCase() + account.type.slice(1)}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <div
                    className={`text-3xl font-bold font-mono ${
                      account.balance >= 0 ? "text-safe" : "text-risk"
                    }`}
                  >
                    {account.balance < 0 ? "-" : ""}{sym}
                    <AnimatedNumber value={Math.abs(account.balance)} />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Added {new Date(account.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </p>
                </CardContent>
              </Card>
            </StaggerItem>
          );
        })}
        {accounts.length === 0 && (
          <StaggerItem className="col-span-full">
            <Card className="py-12 text-center text-muted-foreground">
              <CardContent>
                <Wallet className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">No accounts yet</p>
                <p className="text-xs mt-1">Add your first account to start tracking.</p>
              </CardContent>
            </Card>
          </StaggerItem>
        )}
      </div>

      {/* Net Worth Chart */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle>Net Worth Trend</CardTitle>
            <div className="flex flex-wrap items-center gap-3">
              <ChartTimeRange value={range} onChange={setRange} />
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-chart-2" />
                Net Worth
              </div>
            </div>
          </CardHeader>
          <CardContent className="h-[300px]">
            <NetWorthChart data={netWorthData} currencySymbol={sym} />
          </CardContent>
        </Card>
      </StaggerItem>
    </StaggerContainer>
  );
}
