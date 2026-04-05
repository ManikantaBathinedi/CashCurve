"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import { useData } from "@/lib/store";
import { generateWeeklyDigests, type WeeklyDigest } from "@/lib/weekly-digest";
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Bell,
  Info,
  TrendingUp,
  TrendingDown,
  Clock,
  CheckCheck,
  X,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  ChevronDown,
  ChevronUp,
  BarChart3,
  Receipt,
  Lightbulb,
} from "lucide-react";

const iconConfig = {
  safe: {
    icon: CheckCircle2,
    bg: "bg-safe/25",
    text: "text-safe",
    border: "border-l-safe",
    cardBg: "bg-safe/15 hover:bg-safe/20",
    badge: "border-safe/30 bg-safe/20 text-safe",
  },
  caution: {
    icon: AlertTriangle,
    bg: "bg-caution/25",
    text: "text-caution",
    border: "border-l-caution",
    cardBg: "bg-caution/15 hover:bg-caution/20",
    badge: "border-caution/30 bg-caution/20 text-caution",
  },
  risk: {
    icon: Flame,
    bg: "bg-risk/25",
    text: "text-risk",
    border: "border-l-risk",
    cardBg: "bg-risk/15 hover:bg-risk/20",
    badge: "border-risk/30 bg-risk/20 text-risk",
  },
  info: {
    icon: TrendingUp,
    bg: "bg-chart-2/25",
    text: "text-chart-2",
    border: "border-l-chart-2",
    cardBg: "bg-chart-2/15 hover:bg-chart-2/20",
    badge: "border-chart-2/30 bg-chart-2/20 text-chart-2",
  },
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

export default function InboxPage() {
  const { alerts, markAlertRead, deleteAlert, unreadAlertCount, transactions, currency } = useData();
  const [tab, setTab] = useState<"alerts" | "digests">("alerts");
  const [expandedDigest, setExpandedDigest] = useState<string | null>(null);

  const sym = currency.symbol;

  const digests = useMemo(() => generateWeeklyDigests(transactions), [transactions]);

  return (
    <StaggerContainer className="space-y-8">
      <StaggerItem>
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Inbox</h1>
            <p className="text-muted-foreground mt-1">
              Proactive alerts, insights, and weekly summaries.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {tab === "alerts" && unreadAlertCount > 0 && (
              <Badge className="gap-1.5 bg-caution/15 text-caution border border-caution/30 px-3 py-1">
                <Bell className="h-3.5 w-3.5" />
                {unreadAlertCount} unread
              </Badge>
            )}
            {tab === "digests" && digests.length > 0 && (
              <Badge className="gap-1.5 bg-primary/15 text-primary border border-primary/30 px-3 py-1">
                <CalendarDays className="h-3.5 w-3.5" />
                {digests.length} week{digests.length !== 1 ? "s" : ""}
              </Badge>
            )}
          </div>
        </div>
      </StaggerItem>

      {/* Tab toggle */}
      <StaggerItem>
        <div className="flex rounded-lg border border-border/50 bg-muted/30 p-0.5 gap-0.5 w-fit" role="tablist">
          {([["alerts", "Alerts", Bell], ["digests", "Weekly Digests", CalendarDays]] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md transition-all ${
                tab === key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              {key === "alerts" && unreadAlertCount > 0 && (
                <span className="ml-1 h-4 min-w-4 rounded-full bg-caution text-[10px] font-bold text-caution-foreground flex items-center justify-center px-1">
                  {unreadAlertCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </StaggerItem>

      {/* Alerts tab */}
      {tab === "alerts" && (
        <div className="space-y-3">
        {alerts.map((alert) => {
          const config = iconConfig[alert.type];
          const Icon = config.icon;
          return (
            <StaggerItem key={alert.id}>
              <Card
                className={`border-l-2 ${config.border} ${config.cardBg} transition-all duration-300 hover:shadow-md cursor-pointer ${
                  alert.read ? "opacity-60" : ""
                }`}
                onClick={() => !alert.read && markAlertRead(alert.id)}
                onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !alert.read) { e.preventDefault(); markAlertRead(alert.id); } }}
                tabIndex={alert.read ? -1 : 0}
                role={alert.read ? undefined : "button"}
                aria-label={alert.read ? undefined : `Mark as read: ${alert.title}`}
              >
                <CardContent className="flex items-start gap-4 pt-6">
                  <div
                    className={`h-9 w-9 rounded-lg ${config.bg} flex items-center justify-center shrink-0`}
                  >
                    <Icon className={`h-4.5 w-4.5 ${config.text}`} />
                  </div>
                  <div className="flex-1 space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold">{alert.title}</p>
                      <Badge
                        variant="outline"
                        className={`text-[10px] py-0 ${config.badge}`}
                      >
                        {alert.type}
                      </Badge>
                      {!alert.read && alert.actionable && (
                        <span className="h-2 w-2 rounded-full bg-caution animate-pulse" />
                      )}
                      {alert.read && (
                        <CheckCheck className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {alert.description}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 pt-1">
                      <Clock className="h-3 w-3" />
                      {timeAgo(alert.timestamp)}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteAlert(alert.id);
                    }}
                    className="shrink-0 h-9 w-9 rounded-md flex items-center justify-center text-muted-foreground hover:text-risk hover:bg-risk/10 transition-colors"
                    aria-label="Delete alert"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </CardContent>
              </Card>
            </StaggerItem>
          );
        })}
        {alerts.length === 0 && (
          <StaggerItem>
            <Card className="py-12 text-center text-muted-foreground">
              <CardContent>
                <Bell className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">No alerts</p>
                <p className="text-xs mt-1">You&apos;re all caught up!</p>
              </CardContent>
            </Card>
          </StaggerItem>
        )}
        </div>
      )}

      {/* Digests tab */}
      {tab === "digests" && (
        <div className="space-y-4">
          {digests.length > 0 ? (
            digests.map((digest) => {
              const isExpanded = expandedDigest === digest.id;
              const isPositive = digest.netSavings >= 0;
              return (
                <StaggerItem key={digest.id}>
                  <Card
                    className={`transition-all duration-300 hover:shadow-md cursor-pointer border-l-2 ${
                      isPositive ? "border-l-safe" : "border-l-caution"
                    }`}
                    onClick={() => setExpandedDigest(isExpanded ? null : digest.id)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setExpandedDigest(isExpanded ? null : digest.id); } }}
                    tabIndex={0}
                    role="button"
                    aria-expanded={isExpanded}
                  >
                    <CardContent className="pt-5 pb-4">
                      {/* Header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`h-9 w-9 rounded-lg flex items-center justify-center ${isPositive ? "bg-safe/15" : "bg-caution/15"}`}>
                            <CalendarDays className={`h-4.5 w-4.5 ${isPositive ? "text-safe" : "text-caution"}`} />
                          </div>
                          <div>
                            <p className="text-sm font-semibold">{digest.weekLabel}</p>
                            <p className="text-xs text-muted-foreground">{digest.transactionCount} transactions</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className={`text-sm font-mono font-semibold ${isPositive ? "text-safe" : "text-risk"}`}>
                              {isPositive ? "+" : "-"}{sym}{Math.abs(digest.netSavings).toLocaleString()}
                            </p>
                            <p className="text-[10px] text-muted-foreground">net</p>
                          </div>
                          {isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      </div>

                      {/* Insight one-liner */}
                      <div className="mt-3 flex items-start gap-2 px-1">
                        <Lightbulb className="h-3.5 w-3.5 text-chart-2 mt-0.5 shrink-0" />
                        <p className="text-xs text-muted-foreground leading-relaxed">{digest.insight}</p>
                      </div>

                      {/* Expanded details */}
                      {isExpanded && (
                        <div className="mt-4 pt-4 border-t border-border/50 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                          {/* KPI row */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div className="rounded-lg bg-safe/10 p-3">
                              <div className="flex items-center gap-1.5 mb-1">
                                <ArrowDownRight className="h-3 w-3 text-safe" />
                                <span className="text-[10px] text-muted-foreground font-medium">Income</span>
                              </div>
                              <p className="text-sm font-mono font-semibold text-safe">{sym}{digest.totalIncome.toLocaleString()}</p>
                              {digest.incomeVsLastWeek !== 0 && (
                                <p className={`text-[10px] mt-0.5 ${digest.incomeVsLastWeek >= 0 ? "text-safe" : "text-risk"}`}>
                                  {digest.incomeVsLastWeek >= 0 ? "+" : ""}{sym}{digest.incomeVsLastWeek.toLocaleString()} vs prev
                                </p>
                              )}
                            </div>
                            <div className="rounded-lg bg-chart-2/10 p-3">
                              <div className="flex items-center gap-1.5 mb-1">
                                <ArrowUpRight className="h-3 w-3 text-chart-2" />
                                <span className="text-[10px] text-muted-foreground font-medium">Expenses</span>
                              </div>
                              <p className="text-sm font-mono font-semibold text-chart-2">{sym}{digest.totalExpenses.toLocaleString()}</p>
                              {digest.expensesVsLastWeek !== 0 && (
                                <p className={`text-[10px] mt-0.5 ${digest.expensesVsLastWeek <= 0 ? "text-safe" : "text-risk"}`}>
                                  {digest.expensesVsLastWeek <= 0 ? "" : "+"}{sym}{digest.expensesVsLastWeek.toLocaleString()} vs prev
                                </p>
                              )}
                            </div>
                            <div className="rounded-lg bg-primary/10 p-3">
                              <div className="flex items-center gap-1.5 mb-1">
                                <Wallet className="h-3 w-3 text-primary" />
                                <span className="text-[10px] text-muted-foreground font-medium">Savings Rate</span>
                              </div>
                              <p className="text-sm font-mono font-semibold text-primary">{digest.savingsRatePct.toFixed(0)}%</p>
                            </div>
                            <div className="rounded-lg bg-muted/50 p-3">
                              <div className="flex items-center gap-1.5 mb-1">
                                <BarChart3 className="h-3 w-3 text-muted-foreground" />
                                <span className="text-[10px] text-muted-foreground font-medium">Daily Avg</span>
                              </div>
                              <p className="text-sm font-mono font-semibold">{sym}{digest.avgDailySpend.toFixed(0)}</p>
                            </div>
                          </div>

                          {/* Top categories */}
                          {digest.topCategories.length > 0 && (
                            <div>
                              <p className="text-xs font-medium text-muted-foreground mb-2">Top Spending Categories</p>
                              <div className="space-y-2">
                                {digest.topCategories.map((cat) => (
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

                          {/* Largest expense */}
                          {digest.largestExpense && (
                            <div className="flex items-center gap-3 rounded-lg bg-risk/5 border border-risk/10 p-3">
                              <Receipt className="h-4 w-4 text-risk shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-medium">Largest expense</p>
                                <p className="text-xs text-muted-foreground truncate">{digest.largestExpense.description}</p>
                              </div>
                              <span className="text-sm font-mono font-semibold text-risk">{sym}{digest.largestExpense.amount.toLocaleString()}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </StaggerItem>
              );
            })
          ) : (
            <StaggerItem>
              <Card className="py-12 text-center text-muted-foreground">
                <CardContent>
                  <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p className="text-sm font-medium">No weekly digests yet</p>
                  <p className="text-xs mt-1">Digests are generated at the end of each week. Keep logging transactions!</p>
                </CardContent>
              </Card>
            </StaggerItem>
          )}
        </div>
      )}
    </StaggerContainer>
  );
}
