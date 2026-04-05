"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useData } from "@/lib/store";
import { INCOME_CATEGORIES } from "@/lib/types";
import {
  PieChart, TrendingUp, Landmark, ShieldCheck, BadgeIndianRupee, Coins, Wallet, Home,
  ChevronDown, ChevronUp, Info, ArrowRight,
} from "lucide-react";
import Link from "next/link";

interface SubItem {
  label: string;
  amount: number;
  color: string;
}

interface SplitItem {
  label: string;
  pct: number;
  amount: number;
  color: string;
  bgColor: string;
  icon: typeof PieChart;
  tip: string;
  action?: { label: string; href: string };
  actual?: number; // what user is actually spending
  subItems?: SubItem[];
}

export function SalarySplitCard() {
  const {
    salarySettings,
    expectedMonthlyIncome,
    loans,
    recurringTemplates,
    currency,
    investments,
    goals,
    transactions,
  } = useData();

  const [expanded, setExpanded] = useState(false);

  const sym = currency.symbol;
  const salary = salarySettings.enabled && salarySettings.amount > 0
    ? salarySettings.amount
    : expectedMonthlyIncome;

  if (salary <= 0) return null;

  // Calculate fixed deductions
  const totalEMI = loans.reduce((sum, l) => sum + l.emiAmount, 0);
  const incomeCategories = new Set(INCOME_CATEGORIES);
  const totalRecurring = recurringTemplates
    .filter((t) => t.isActive && !incomeCategories.has(t.category))
    .reduce((sum, t) => sum + Math.abs(t.amount), 0);

  // Calculate actual spending this month
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const thisMonthExpenses = transactions
    .filter((t) => t.date >= monthStart && t.amount < 0)
    .reduce((sum, t) => sum + Math.abs(t.amount), 0);

  const hasInvestments = investments.length > 0;
  const hasGoals = goals.length > 0;

  // After EMI deduction
  const afterEMI = salary - totalEMI;
  if (afterEMI <= 0) return null;

  // Build recommended split
  const splits: SplitItem[] = [];

  // EMI (fixed)
  if (totalEMI > 0) {
    const pct = Math.round((totalEMI / salary) * 100);
    splits.push({
      label: "Loan EMIs",
      pct,
      amount: totalEMI,
      color: "text-risk",
      bgColor: "bg-risk",
      icon: Home,
      tip: `${loans.length} active loan${loans.length !== 1 ? "s" : ""} — this amount is auto-debited monthly`,
      action: { label: "View Loans", href: "/dashboard/loans" },
      actual: totalEMI,
    });
  }

  // Essentials
  const essentials = Math.max(totalRecurring, Math.round(afterEMI * 0.5));
  const essentialsPct = Math.round((essentials / salary) * 100);
  splits.push({
    label: "Essentials",
    pct: essentialsPct,
    amount: essentials,
    color: "text-caution",
    bgColor: "bg-caution",
    icon: Wallet,
    tip: "Rent, groceries, utilities, transport — keep this under 50% of take-home pay",
    action: { label: "View Spending", href: "/dashboard/spending" },
    actual: thisMonthExpenses > 0 ? thisMonthExpenses : undefined,
  });

  const remaining = salary - totalEMI - essentials;
  if (remaining <= 0) {
    return (
      <Card className="bg-gradient-to-br from-caution/10 via-transparent to-transparent border-caution/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <PieChart className="h-4 w-4 text-primary" /> Salary Split Recommendation
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Your fixed expenses ({sym}{(totalEMI + essentials).toLocaleString()}) consume your entire
            {sym}{salary.toLocaleString()} salary. No room left for savings.
          </p>

          <div className="bg-risk/10 rounded-lg p-3 border border-risk/20">
            <p className="text-xs font-medium text-risk mb-1">⚠️ What you can do:</p>
            <ul className="text-xs text-muted-foreground space-y-1">
              <li>• Review recurring bills — any that can be reduced or cancelled?</li>
              <li>• Check if any subscriptions are unused</li>
              <li>• Consider refinancing loans for lower EMI</li>
            </ul>
          </div>

          <div className="flex gap-2">
            <Link href="/dashboard/spending">
              <Button variant="outline" size="sm" className="text-xs">Review Spending</Button>
            </Link>
            <Link href="/dashboard/loans">
              <Button variant="outline" size="sm" className="text-xs">Review Loans</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Split remaining
  const emergency = Math.round(remaining * 0.2);
  const savingsGoals = Math.round(remaining * 0.25);
  const investmentAlloc = Math.round(remaining * 0.2);
  const discretionary = remaining - emergency - savingsGoals - investmentAlloc;

  const actualGoalContrib = goals.reduce((s, g) => s + g.monthlyContribution, 0);
  const actualInvestMonthly = investments.reduce((s, i) => s + (i.monthlyContribution ?? 0), 0);

  splits.push({
    label: "Emergency Fund",
    pct: Math.round((emergency / salary) * 100),
    amount: emergency,
    color: "text-safe",
    bgColor: "bg-safe",
    icon: ShieldCheck,
    tip: "Keep 3-6 months of expenses in a savings account you don't touch",
  });

  // Build goal sub-items
  const goalSubItems: SubItem[] = hasGoals
    ? goals.map((g) => ({
        label: `${g.icon ? g.icon + " " : ""}${g.name}`,
        amount: g.monthlyContribution,
        color: "text-chart-2",
      }))
    : [];

  splits.push({
    label: "Savings & Goals",
    pct: Math.round((savingsGoals / salary) * 100),
    amount: savingsGoals,
    color: "text-chart-2",
    bgColor: "bg-chart-2",
    icon: TrendingUp,
    tip: hasGoals
      ? `${goals.length} goals — contributing ${sym}${actualGoalContrib.toLocaleString()}/mo`
      : "Set a goal (vacation, gadget, house) to stay motivated",
    action: { label: hasGoals ? "View Goals" : "Set a Goal", href: "/dashboard/goals" },
    actual: actualGoalContrib > 0 ? actualGoalContrib : undefined,
    subItems: goalSubItems.length > 0 ? goalSubItems : undefined,
  });

  // Build investment sub-items by asset class
  const investSubItems: SubItem[] = [];
  if (hasInvestments) {
    const byClass = new Map<string, number>();
    for (const inv of investments) {
      const sip = inv.monthlyContribution ?? 0;
      if (sip > 0) {
        byClass.set(inv.assetClass, (byClass.get(inv.assetClass) ?? 0) + sip);
      }
    }
    const classColors: Record<string, string> = {
      "Mutual Funds": "text-chart-2",
      Stocks: "text-primary",
      Gold: "text-caution",
      Silver: "text-muted-foreground",
      "Fixed Deposit": "text-safe",
      Bonds: "text-chart-4",
      Crypto: "text-risk",
      "Real Estate": "text-chart-2",
      Other: "text-muted-foreground",
    };
    for (const [cls, amt] of byClass) {
      investSubItems.push({ label: cls, amount: amt, color: classColors[cls] ?? "text-primary" });
    }
    investSubItems.sort((a, b) => b.amount - a.amount);
  }

  splits.push({
    label: "Investments",
    pct: Math.round((investmentAlloc / salary) * 100),
    amount: investmentAlloc,
    color: "text-primary",
    bgColor: "bg-primary",
    icon: Coins,
    tip: hasInvestments
      ? `${investments.length} holding${investments.length !== 1 ? "s" : ""} — SIPs: ${sym}${actualInvestMonthly.toLocaleString()}/mo`
      : "Start with SIPs or gold — even small amounts compound over time",
    action: { label: hasInvestments ? "View Portfolio" : "Add Investment", href: "/dashboard/investments" },
    actual: actualInvestMonthly > 0 ? actualInvestMonthly : undefined,
    subItems: investSubItems.length > 0 ? investSubItems : undefined,
  });

  splits.push({
    label: "Discretionary",
    pct: Math.round((discretionary / salary) * 100),
    amount: discretionary,
    color: "text-muted-foreground",
    bgColor: "bg-muted-foreground",
    icon: BadgeIndianRupee,
    tip: "Shopping, dining out, entertainment — guilt-free spending after the basics are covered",
  });

  return (
    <Card className={`transition-all duration-300 hover:shadow-lg ${expanded ? "bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border-primary/20" : "bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-orange-500/15 border-amber-500/30 shadow-md"}`}>
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left"
      >
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <PieChart className={`h-4 w-4 ${expanded ? "text-primary" : "text-amber-500"}`} /> Salary Split Recommendation
            <span className="ml-auto">
              {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-amber-500" />}
            </span>
          </CardTitle>
          <p className="text-xs text-muted-foreground leading-relaxed mt-1">
            Here&apos;s how we suggest splitting your <span className="font-semibold text-foreground">{sym}{salary.toLocaleString()}</span> monthly income
            {totalEMI > 0 && <> (after <span className="text-risk font-medium">{sym}{totalEMI.toLocaleString()}</span> in EMIs)</>}.
            {!expanded && <span className="text-amber-500 font-medium ml-1">Tap to expand</span>}
          </p>
        </CardHeader>
      </button>
      {expanded && (
        <CardContent className="space-y-2 pt-0">
          {splits.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-lg border bg-card/50 p-3 hover:bg-accent/30 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-foreground/5 flex items-center justify-center shrink-0">
                    <Icon className={`h-4 w-4 ${item.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{item.label}</span>
                      <div className="text-right">
                        <span className={`text-sm font-bold font-mono ${item.color}`}>
                          {sym}{item.amount.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-muted-foreground ml-1">({item.pct}%)</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 bg-muted/50 rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full transition-all duration-700 ${item.bgColor}`}
                          style={{ width: `${Math.min(item.pct, 100)}%` }}
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1">{item.tip}</p>
                    {item.actual !== undefined && (
                      <p className="text-[11px] mt-0.5">
                        <span className="text-muted-foreground">Actual: </span>
                        <span className={item.actual > item.amount ? "text-risk font-medium" : "text-safe font-medium"}>
                          {sym}{item.actual.toLocaleString()}
                        </span>
                        {item.actual > item.amount && (
                          <span className="text-risk text-[10px]"> (+{sym}{(item.actual - item.amount).toLocaleString()} over)</span>
                        )}
                      </p>
                    )}
                  </div>
                </div>
                {item.subItems && item.subItems.length > 0 && (
                  <div className="mt-2 ml-11 space-y-1 border-l-2 border-muted pl-3">
                    {item.subItems.map((sub) => (
                      <div key={sub.label} className="flex items-center justify-between">
                        <span className="text-[11px] text-muted-foreground">{sub.label}</span>
                        <span className={`text-[11px] font-medium font-mono ${sub.color}`}>
                          {sym}{sub.amount.toLocaleString()}/mo
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {item.action && (
                  <Link
                    href={item.action.href}
                    className="flex items-center gap-1 text-[11px] text-primary hover:underline mt-2 ml-11"
                  >
                    {item.action.label}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            );
          })}

          <div className="flex items-start gap-2 rounded-lg bg-accent/30 p-3 mt-1">
            <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Based on the <span className="font-medium text-foreground">50/20/30 rule</span> adjusted for your EMIs and bills.
              Ask <Link href="/dashboard/ask" className="text-primary hover:underline">AI Chat</Link> for a personalized plan.
            </p>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
