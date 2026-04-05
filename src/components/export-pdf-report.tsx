"use client";

import { useState, useMemo } from "react";
import { useData } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileText, Download, Check } from "lucide-react";

function formatCurrency(sym: string, val: number) {
  return `${sym}${Math.abs(val).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

/** Escape HTML special characters to prevent XSS */
function esc(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

type Period = "this-month" | "last-month" | "3-months" | "6-months" | "this-year" | "all-time" | "custom";

interface SectionToggles {
  summary: boolean;
  forecast: boolean;
  spending: boolean;
  budgets: boolean;
  accounts: boolean;
  goals: boolean;
  investments: boolean;
  transactions: boolean;
}

function getDateRange(period: Period, customFrom: string, customTo: string): { from: Date; to: Date; label: string } {
  const now = new Date();
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

  switch (period) {
    case "this-month":
      return { from: new Date(now.getFullYear(), now.getMonth(), 1), to, label: now.toLocaleDateString("en-US", { month: "long", year: "numeric" }) };
    case "last-month": {
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return { from: lm, to: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59), label: lm.toLocaleDateString("en-US", { month: "long", year: "numeric" }) };
    }
    case "3-months":
      return { from: new Date(now.getFullYear(), now.getMonth() - 2, 1), to, label: "Last 3 Months" };
    case "6-months":
      return { from: new Date(now.getFullYear(), now.getMonth() - 5, 1), to, label: "Last 6 Months" };
    case "this-year":
      return { from: new Date(now.getFullYear(), 0, 1), to, label: `${now.getFullYear()}` };
    case "all-time":
      return { from: new Date(2000, 0, 1), to, label: "All Time" };
    case "custom": {
      const f = customFrom ? new Date(customFrom) : new Date(now.getFullYear(), now.getMonth(), 1);
      const t = customTo ? new Date(customTo + "T23:59:59") : to;
      return { from: f, to: t, label: `${f.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} – ${t.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` };
    }
  }
}

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: "this-month", label: "This Month" },
  { value: "last-month", label: "Last Month" },
  { value: "3-months", label: "Last 3 Months" },
  { value: "6-months", label: "Last 6 Months" },
  { value: "this-year", label: "This Year" },
  { value: "all-time", label: "All Time" },
  { value: "custom", label: "Custom Range" },
];

export function ExportPdfReport() {
  const {
    accounts,
    transactions,
    goals,
    investments,
    portfolioSummary,
    forecast,
    budgets,
    currency,
    recurringTotal,
    recurringCount,
    totalNetWorth,
  } = useData();

  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState<Period>("this-month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [sections, setSections] = useState<SectionToggles>({
    summary: true,
    forecast: true,
    spending: true,
    budgets: true,
    accounts: true,
    goals: true,
    investments: true,
    transactions: false,
  });

  const sym = currency.symbol;

  const reportData = useMemo(() => {
    const { from, to, label } = getDateRange(period, customFrom, customTo);

    const filtered = transactions.filter((t) => {
      const d = new Date(t.date);
      return d >= from && d <= to;
    });

    const financialTx = filtered.filter((t) => t.category !== "Transfer");

    const income = financialTx.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const expenses = Math.abs(financialTx.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0));
    const net = income - expenses;
    const savingsRate = income > 0 ? ((income - expenses) / income) * 100 : 0;

    const months = new Set(financialTx.map((t) => t.date.slice(0, 7))).size || 1;
    const avgMonthlyExpenses = expenses / months;
    const avgMonthlyIncome = income / months;
    const dailyAvg = (() => {
      const diffDays = Math.max(1, Math.round((to.getTime() - from.getTime()) / 86400000));
      return Math.round(expenses / diffDays);
    })();

    const catMap = new Map<string, number>();
    financialTx.filter((t) => t.amount < 0).forEach((t) => {
      catMap.set(t.category, (catMap.get(t.category) || 0) + Math.abs(t.amount));
    });
    const categoryBreakdown = Array.from(catMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({
        name,
        value,
        pct: expenses > 0 ? Math.round((value / expenses) * 100) : 0,
      }));

    const monthMap = new Map<string, { income: number; expenses: number }>();
    financialTx.forEach((t) => {
      const key = t.date.slice(0, 7);
      const existing = monthMap.get(key) || { income: 0, expenses: 0 };
      if (t.amount > 0) existing.income += t.amount;
      else existing.expenses += Math.abs(t.amount);
      monthMap.set(key, existing);
    });
    const monthlyBreakdown = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({
        month,
        label: new Date(month + "-01").toLocaleDateString("en-US", { month: "short", year: "numeric" }),
        ...data,
        net: data.income - data.expenses,
      }));

    const recentTx = [...filtered].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 50);

    return { label, from, to, txCount: filtered.length, income, expenses, net, savingsRate, avgMonthlyExpenses, avgMonthlyIncome, dailyAvg, categoryBreakdown, monthlyBreakdown, recentTx, months };
  }, [transactions, period, customFrom, customTo]);

  function toggleSection(key: keyof SectionToggles) {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function generateReport() {
    const now = new Date();
    const { label, income, expenses, net, savingsRate, dailyAvg, categoryBreakdown: cats, monthlyBreakdown, recentTx, months } = reportData;

    const topCategories = cats
      .slice(0, 10)
      .map(
        (c) =>
          `<tr><td style="padding:6px 12px;border-bottom:1px solid #eee">${esc(c.name)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right;font-family:monospace">${formatCurrency(sym, c.value)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right">${c.pct}%</td></tr>`
      )
      .join("");

    const accountRows = accounts
      .map(
        (a) =>
          `<tr><td style="padding:6px 12px;border-bottom:1px solid #eee">${esc(a.name)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee">${esc(a.type)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right;font-family:monospace;color:${a.balance >= 0 ? '#22c55e' : '#ef4444'}">${formatCurrency(sym, a.balance)}</td></tr>`
      )
      .join("");

    const goalRows = goals
      .map((g) => {
        const pct = g.targetAmount > 0 ? Math.round((g.currentAmount / g.targetAmount) * 100) : 0;
        return `<tr><td style="padding:6px 12px;border-bottom:1px solid #eee">${esc(g.name)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right;font-family:monospace">${formatCurrency(sym, g.currentAmount)} / ${formatCurrency(sym, g.targetAmount)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right">${pct}%</td></tr>`;
      })
      .join("");

    const budgetRows = Object.entries(budgets)
      .map(([cat, limit]) => {
        const spent = cats.find((c) => c.name === cat)?.value ?? 0;
        const pct = limit > 0 ? Math.min(Math.round((spent / limit) * 100), 100) : 0;
        const over = spent > limit;
        return `<tr><td style="padding:6px 12px;border-bottom:1px solid #eee">${esc(cat)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right;font-family:monospace">${formatCurrency(sym, spent)} / ${formatCurrency(sym, limit)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right;color:${over ? '#ef4444' : '#22c55e'}">${pct}%${over ? ' ⚠' : ''}</td></tr>`;
      })
      .join("");

    // SVG bar chart for monthly income vs expenses
    const chartSvg = monthlyBreakdown.length > 1 ? (() => {
      const maxVal = Math.max(...monthlyBreakdown.map((m) => Math.max(m.income, m.expenses)), 1);
      const barW = Math.max(20, Math.min(60, 600 / monthlyBreakdown.length - 8));
      const chartW = monthlyBreakdown.length * (barW * 2 + 12) + 60;
      const chartH = 200;
      const bars = monthlyBreakdown.map((m, i) => {
        const x = 30 + i * (barW * 2 + 12);
        const incH = (m.income / maxVal) * (chartH - 40);
        const expH = (m.expenses / maxVal) * (chartH - 40);
        return `<rect x="${x}" y="${chartH - 20 - incH}" width="${barW}" height="${incH}" fill="#22c55e" rx="3" opacity="0.8"/>
          <rect x="${x + barW + 2}" y="${chartH - 20 - expH}" width="${barW}" height="${expH}" fill="#ef4444" rx="3" opacity="0.8"/>
          <text x="${x + barW}" y="${chartH - 4}" text-anchor="middle" font-size="9" fill="#666">${m.label.split(" ")[0]}</text>`;
      }).join("\n");
      return `<svg width="${Math.min(chartW, 720)}" height="${chartH + 10}" viewBox="0 0 ${chartW} ${chartH + 10}" xmlns="http://www.w3.org/2000/svg" style="margin:12px auto;display:block">
          <text x="10" y="15" font-size="11" fill="#666" font-weight="600">Income vs Expenses</text>
          <rect x="0" y="22" width="${chartW}" height="1" fill="#eee"/>
          ${bars}
          <rect x="${chartW - 120}" y="4" width="10" height="10" fill="#22c55e" rx="2"/>
          <text x="${chartW - 106}" y="13" font-size="10" fill="#666">Income</text>
          <rect x="${chartW - 60}" y="4" width="10" height="10" fill="#ef4444" rx="2"/>
          <text x="${chartW - 46}" y="13" font-size="10" fill="#666">Expenses</text>
        </svg>`;
    })() : "";

    // SVG pie chart for spending categories
    const pieSvg = cats.length > 0 ? (() => {
      const colors = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#14b8a6", "#f97316", "#64748b"];
      const total = cats.reduce((s, c) => s + c.value, 0);
      let cumAngle = 0;
      const slices = cats.slice(0, 8).map((c, i) => {
        const angle = (c.value / total) * 360;
        const startAngle = cumAngle;
        cumAngle += angle;
        const r = 70;
        const cx = 120, cy = 110;
        const x1 = cx + r * Math.cos((startAngle - 90) * Math.PI / 180);
        const y1 = cy + r * Math.sin((startAngle - 90) * Math.PI / 180);
        const x2 = cx + r * Math.cos((startAngle + angle - 90) * Math.PI / 180);
        const y2 = cy + r * Math.sin((startAngle + angle - 90) * Math.PI / 180);
        const large = angle > 180 ? 1 : 0;
        return `<path d="M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z" fill="${colors[i % colors.length]}" opacity="0.85"/>`;
      }).join("");
      const legend = cats.slice(0, 8).map((c, i) =>
        `<text x="250" y="${30 + i * 22}" font-size="11" fill="#444"><tspan fill="${colors[i % colors.length]}" font-size="14">&#9679;</tspan> ${esc(c.name)} — ${c.pct}%</text>`
      ).join("");
      const svgH = Math.max(220, 30 + cats.slice(0, 8).length * 22);
      return `<svg width="500" height="${svgH}" viewBox="0 0 500 ${svgH}" xmlns="http://www.w3.org/2000/svg" style="margin:12px auto;display:block">
          <text x="10" y="15" font-size="11" fill="#666" font-weight="600">Spending Breakdown</text>
          ${slices}
          <circle cx="120" cy="110" r="40" fill="white"/>
          ${legend}
        </svg>`;
    })() : "";

    // Monthly table
    const monthlyRows = monthlyBreakdown.map((m) =>
      `<tr><td style="padding:6px 12px;border-bottom:1px solid #eee">${m.label}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right;font-family:monospace;color:#22c55e">${formatCurrency(sym, m.income)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right;font-family:monospace;color:#ef4444">${formatCurrency(sym, m.expenses)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right;font-family:monospace;color:${m.net >= 0 ? '#22c55e' : '#ef4444'}">${m.net >= 0 ? '+' : '-'}${formatCurrency(sym, m.net)}</td></tr>`
    ).join("");

    // Transaction rows
    const txRows = recentTx.map((t) => {
      const acct = accounts.find((a) => a.id === t.accountId);
      return `<tr><td style="padding:4px 8px;border-bottom:1px solid #f5f5f5;font-size:11px">${new Date(t.date).toLocaleDateString()}</td><td style="padding:4px 8px;border-bottom:1px solid #f5f5f5;font-size:11px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.description)}</td><td style="padding:4px 8px;border-bottom:1px solid #f5f5f5;font-size:11px">${esc(t.category)}</td><td style="padding:4px 8px;border-bottom:1px solid #f5f5f5;font-size:11px;text-align:right;font-family:monospace;color:${t.amount >= 0 ? '#22c55e' : '#ef4444'}">${t.amount >= 0 ? '+' : '-'}${formatCurrency(sym, t.amount)}</td><td style="padding:4px 8px;border-bottom:1px solid #f5f5f5;font-size:11px;color:#999">${acct ? esc(acct.name) : '—'}</td></tr>`;
    }).join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>CashCurve Report — ${label}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1a1a2e; padding: 40px; max-width: 800px; margin: 0 auto; line-height: 1.5; }
  h1 { font-size: 28px; font-weight: 800; margin-bottom: 4px; }
  h2 { font-size: 18px; font-weight: 700; margin: 32px 0 12px; padding-bottom: 8px; border-bottom: 2px solid #6366f1; color: #6366f1; }
  .subtitle { color: #666; font-size: 14px; margin-bottom: 24px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 24px; }
  .kpi { border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; text-align: center; }
  .kpi-value { font-size: 24px; font-weight: 700; font-family: monospace; }
  .kpi-label { font-size: 12px; color: #666; margin-top: 4px; }
  .green { color: #22c55e; }
  .red { color: #ef4444; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  th { text-align: left; padding: 8px 12px; background: #f9fafb; border-bottom: 2px solid #e5e7eb; font-size: 12px; text-transform: uppercase; color: #666; }
  .footer { margin-top: 40px; text-align: center; font-size: 11px; color: #999; border-top: 1px solid #eee; padding-top: 16px; }
  .badge { display: inline-block; background: #f0f0ff; color: #6366f1; font-size: 11px; padding: 2px 8px; border-radius: 6px; margin-left: 8px; }
  @media print { body { padding: 20px; } }
</style>
</head>
<body>
<h1>CashCurve — Financial Report</h1>
<p class="subtitle">${label}<span class="badge">${reportData.txCount} transactions</span> · Generated ${now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>

${sections.summary ? `<h2>Financial Summary</h2>
<div class="kpi-grid">
  <div class="kpi"><div class="kpi-value">${formatCurrency(sym, totalNetWorth)}</div><div class="kpi-label">Current Net Worth</div></div>
  <div class="kpi"><div class="kpi-value green">${formatCurrency(sym, income)}</div><div class="kpi-label">Total Income</div></div>
  <div class="kpi"><div class="kpi-value red">${formatCurrency(sym, expenses)}</div><div class="kpi-label">Total Expenses</div></div>
  <div class="kpi"><div class="kpi-value ${net >= 0 ? 'green' : 'red'}">${net >= 0 ? '+' : '-'}${formatCurrency(sym, net)}</div><div class="kpi-label">Net ${period === 'this-month' || period === 'last-month' ? 'Surplus' : 'Balance'}</div></div>
  <div class="kpi"><div class="kpi-value">${savingsRate.toFixed(1)}%</div><div class="kpi-label">Savings Rate</div></div>
  <div class="kpi"><div class="kpi-value">${formatCurrency(sym, dailyAvg)}</div><div class="kpi-label">Daily Avg Spend</div></div>
</div>
${months > 1 ? `<div class="kpi-grid">
  <div class="kpi"><div class="kpi-value">${formatCurrency(sym, reportData.avgMonthlyIncome)}</div><div class="kpi-label">Avg Monthly Income</div></div>
  <div class="kpi"><div class="kpi-value">${formatCurrency(sym, reportData.avgMonthlyExpenses)}</div><div class="kpi-label">Avg Monthly Expenses</div></div>
  <div class="kpi"><div class="kpi-value">${months}</div><div class="kpi-label">Months Covered</div></div>
</div>` : ''}` : ''}

${sections.forecast && (period === 'this-month' || period === 'last-month') ? `<h2>30-Day Forecast</h2>
<div class="kpi-grid">
  <div class="kpi"><div class="kpi-value">${formatCurrency(sym, forecast.lowestBalance)}</div><div class="kpi-label">Lowest Balance (${forecast.lowestDateLabel})</div></div>
  <div class="kpi"><div class="kpi-value">${formatCurrency(sym, forecast.endOfMonthBalance)}</div><div class="kpi-label">End of Month</div></div>
  <div class="kpi"><div class="kpi-value">${forecast.bufferStatus}</div><div class="kpi-label">Buffer Status</div></div>
</div>` : ''}

${recurringCount > 0 && sections.summary ? `<h2>Recurring Bills</h2><p style="margin-bottom:12px">${recurringCount} active templates totaling <strong style="font-family:monospace">${formatCurrency(sym, recurringTotal)}</strong>/month</p>` : ''}

${sections.spending ? `<h2>Spending by Category</h2>
${pieSvg}
<table>
  <tr><th>Category</th><th style="text-align:right">Amount</th><th style="text-align:right">Share</th></tr>
  ${topCategories || '<tr><td colspan="3" style="text-align:center;padding:16px;color:#999">No expenses in this period</td></tr>'}
</table>` : ''}

${sections.spending && monthlyBreakdown.length > 1 ? `<h2>Monthly Trends</h2>
${chartSvg}
<table>
  <tr><th>Month</th><th style="text-align:right">Income</th><th style="text-align:right">Expenses</th><th style="text-align:right">Net</th></tr>
  ${monthlyRows}
</table>` : ''}

${sections.budgets && budgetRows ? `<h2>Budget Tracking</h2><table><tr><th>Category</th><th style="text-align:right">Spent / Budget</th><th style="text-align:right">Usage</th></tr>${budgetRows}</table>` : ''}

${sections.accounts ? `<h2>Accounts</h2>
<table>
  <tr><th>Account</th><th>Type</th><th style="text-align:right">Balance</th></tr>
  ${accountRows || '<tr><td colspan="3" style="text-align:center;padding:16px;color:#999">No accounts</td></tr>'}
</table>` : ''}

${sections.goals && goals.length > 0 ? `<h2>Goals</h2><table><tr><th>Goal</th><th style="text-align:right">Progress</th><th style="text-align:right">%</th></tr>${goalRows}</table>` : ''}

${sections.investments && investments.length > 0 ? `<h2>Investment Portfolio</h2>
<div class="kpi-grid">
  <div class="kpi"><div class="kpi-value">${formatCurrency(sym, portfolioSummary.totalCurrentValue)}</div><div class="kpi-label">Portfolio Value</div></div>
  <div class="kpi"><div class="kpi-value">${formatCurrency(sym, portfolioSummary.totalInvested)}</div><div class="kpi-label">Total Invested</div></div>
  <div class="kpi"><div class="kpi-value ${portfolioSummary.totalGainLoss >= 0 ? 'green' : 'red'}">${portfolioSummary.totalGainLoss >= 0 ? '+' : '-'}${formatCurrency(sym, portfolioSummary.totalGainLoss)} (${portfolioSummary.totalGainLossPct.toFixed(1)}%)</div><div class="kpi-label">Returns</div></div>
</div>` : ''}

${sections.transactions && recentTx.length > 0 ? `<h2>Transactions${recentTx.length >= 50 ? ' (Latest 50)' : ''}</h2>
<table>
  <tr><th>Date</th><th>Description</th><th>Category</th><th style="text-align:right">Amount</th><th>Account</th></tr>
  ${txRows}
</table>` : ''}

<div class="footer">
  CashCurve — See tomorrow's money, today.<br/>
  Report period: ${label} · Generated locally. Your data never leaves your device.
</div>
</body>
</html>`;

    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
      setTimeout(() => printWindow.print(), 500);
    } else {
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cashcurve-report-${new Date().toISOString().split("T")[0]}.html`;
      a.click();
      URL.revokeObjectURL(url);
    }
    setOpen(false);
  }

  const sectionItems: { key: keyof SectionToggles; label: string }[] = [
    { key: "summary", label: "Financial Summary" },
    { key: "forecast", label: "30-Day Forecast" },
    { key: "spending", label: "Spending & Charts" },
    { key: "budgets", label: "Budget Tracking" },
    { key: "accounts", label: "Accounts" },
    { key: "goals", label: "Goals" },
    { key: "investments", label: "Investments & Assets" },
    { key: "transactions", label: "Transaction List" },
  ];

  return (
    <>
      <Button variant="outline" size="sm" className="gap-2" onClick={() => setOpen(true)} aria-label="Export report">
        <FileText className="h-4 w-4" />
        <span className="hidden sm:inline">Export Report</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Export Financial Report
            </DialogTitle>
            <DialogDescription>
              Choose a time period and sections to include in your printable report.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 pt-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Report Period</label>
              <div className="grid grid-cols-2 gap-2">
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPeriod(opt.value)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-all ${
                      period === opt.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:bg-accent text-muted-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {period === "custom" && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">From</label>
                    <Input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">To</label>
                    <Input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="flex justify-between text-xs text-muted-foreground mb-2">
                <span>{reportData.label}</span>
                <span className="font-medium text-foreground">{reportData.txCount} transactions</span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <div className="text-sm font-semibold font-mono text-safe">{formatCurrency(sym, reportData.income)}</div>
                  <div className="text-[10px] text-muted-foreground">Income</div>
                </div>
                <div>
                  <div className="text-sm font-semibold font-mono text-risk">{formatCurrency(sym, reportData.expenses)}</div>
                  <div className="text-[10px] text-muted-foreground">Expenses</div>
                </div>
                <div>
                  <div className={`text-sm font-semibold font-mono ${reportData.net >= 0 ? "text-safe" : "text-risk"}`}>
                    {reportData.net >= 0 ? "+" : "-"}{formatCurrency(sym, reportData.net)}
                  </div>
                  <div className="text-[10px] text-muted-foreground">Net</div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Include Sections</label>
              <div className="grid grid-cols-2 gap-2">
                {sectionItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleSection(item.key)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-all ${
                      sections[item.key]
                        ? "border-primary/50 bg-primary/5 text-foreground"
                        : "border-border text-muted-foreground hover:bg-accent"
                    }`}
                  >
                    <div className={`h-4 w-4 rounded border flex items-center justify-center transition-colors ${
                      sections[item.key] ? "bg-primary border-primary" : "border-muted-foreground/30"
                    }`}>
                      {sections[item.key] && <Check className="h-3 w-3 text-primary-foreground" />}
                    </div>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <Button className="w-full gap-2" onClick={generateReport}>
              <Download className="h-4 w-4" />
              Generate Report
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
