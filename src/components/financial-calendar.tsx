"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Repeat,
  CalendarDays,
} from "lucide-react";
import type { Transaction } from "@/lib/types";
import type { RecurringTemplate } from "@/lib/csv-parser";

interface FinancialCalendarProps {
  transactions: Transaction[];
  recurringTemplates: RecurringTemplate[];
  currencySymbol: string;
}

interface DayData {
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  transactions: Transaction[];
  /** Upcoming recurring bills expected this day (not yet logged) */
  upcomingBills: RecurringTemplate[];
  totalIncome: number;
  totalExpense: number;
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function FinancialCalendar({ transactions, recurringTemplates, currencySymbol }: FinancialCalendarProps) {
  const today = new Date();
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [selectedDay, setSelectedDay] = useState<DayData | null>(null);

  const sym = currencySymbol;

  const calendarDays: DayData[] = useMemo(() => {
    const daysInMonth = getDaysInMonth(viewYear, viewMonth);
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun
    const days: DayData[] = [];

    // Transaction lookup by date key "YYYY-MM-DD"
    const txByDate = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      const d = tx.date.split("T")[0];
      const list = txByDate.get(d) || [];
      list.push(tx);
      txByDate.set(d, list);
    }

    // Recurring templates: active ones, by dayOfMonth
    const activeTemplates = recurringTemplates.filter((t) => t.isActive);

    // Set of days in this month that already have a recurring tx logged
    const loggedRecurringDays = new Set<number>();
    for (const tx of transactions) {
      const d = new Date(tx.date);
      if (d.getFullYear() === viewYear && d.getMonth() === viewMonth && tx.isRecurring) {
        loggedRecurringDays.add(d.getDate());
      }
    }

    // Previous month padding
    const prevMonthDays = getDaysInMonth(viewYear, viewMonth - 1);
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const date = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
      days.push({ date, isCurrentMonth: false, isToday: false, transactions: [], upcomingBills: [], totalIncome: 0, totalExpense: 0 });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(viewYear, viewMonth, d);
      const dateKey = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayTx = txByDate.get(dateKey) || [];
      const totalIncome = dayTx.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
      const totalExpense = Math.abs(dayTx.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0));

      // Upcoming bills: templates expected on this day that haven't been logged yet
      const isFutureOrToday = date >= new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const upcomingBills = isFutureOrToday && !loggedRecurringDays.has(d)
        ? activeTemplates.filter((t) => t.dayOfMonth === d)
        : [];

      days.push({
        date,
        isCurrentMonth: true,
        isToday: isSameDay(date, today),
        transactions: dayTx,
        upcomingBills,
        totalIncome,
        totalExpense,
      });
    }

    // Next month padding to fill grid (6 rows × 7 = 42)
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      const date = new Date(viewYear, viewMonth + 1, i);
      days.push({ date, isCurrentMonth: false, isToday: false, transactions: [], upcomingBills: [], totalIncome: 0, totalExpense: 0 });
    }

    return days;
  }, [transactions, recurringTemplates, viewYear, viewMonth, today]);

  function prevMonth() {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
    setSelectedDay(null);
  }

  function nextMonth() {
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
    setSelectedDay(null);
  }

  function goToToday() {
    setViewMonth(today.getMonth());
    setViewYear(today.getFullYear());
    setSelectedDay(null);
  }

  const monthLabel = new Date(viewYear, viewMonth).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Monthly totals for the header
  const monthTotals = useMemo(() => {
    const monthDays = calendarDays.filter((d) => d.isCurrentMonth);
    const income = monthDays.reduce((s, d) => s + d.totalIncome, 0);
    const expense = monthDays.reduce((s, d) => s + d.totalExpense, 0);
    const upcoming = monthDays.reduce((s, d) => s + d.upcomingBills.reduce((bs, b) => bs + Math.abs(b.amount), 0), 0);
    return { income, expense, upcoming };
  }, [calendarDays]);

  return (
    <div className="space-y-4">
      {/* Calendar header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={prevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h3 className="text-base font-semibold min-w-[160px] text-center">{monthLabel}</h3>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={nextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="h-7 text-xs ml-1" onClick={goToToday}>
            Today
          </Button>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-safe" /> Income {sym}{monthTotals.income.toLocaleString()}
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-risk" /> Expenses {sym}{monthTotals.expense.toLocaleString()}
          </span>
          {monthTotals.upcoming > 0 && (
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-chart-2 animate-pulse" /> Upcoming {sym}{monthTotals.upcoming.toLocaleString()}
            </span>
          )}
        </div>
      </div>

      {/* Week day headers */}
      <div className="grid grid-cols-7 gap-px">
        {weekDays.map((d) => (
          <div key={d} className="text-center text-[11px] font-medium text-muted-foreground py-1.5">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-px bg-border/30 rounded-lg overflow-hidden">
        {calendarDays.map((day, i) => {
          const hasActivity = day.transactions.length > 0 || day.upcomingBills.length > 0;
          const isSelected = selectedDay && isSameDay(selectedDay.date, day.date);

          return (
            <button
              key={i}
              onClick={() => day.isCurrentMonth && hasActivity ? setSelectedDay(isSelected ? null : day) : undefined}
              disabled={!day.isCurrentMonth || !hasActivity}
              className={`
                relative min-h-[72px] p-1.5 text-left transition-all
                ${day.isCurrentMonth ? "bg-card" : "bg-muted/30"}
                ${day.isToday ? "ring-1 ring-primary ring-inset" : ""}
                ${isSelected ? "bg-primary/10 ring-1 ring-primary" : ""}
                ${day.isCurrentMonth && hasActivity ? "hover:bg-accent cursor-pointer" : "cursor-default"}
              `}
            >
              <span className={`text-xs font-medium ${
                !day.isCurrentMonth ? "text-muted-foreground/40"
                : day.isToday ? "text-primary font-bold"
                : "text-foreground"
              }`}>
                {day.date.getDate()}
              </span>

              {day.isCurrentMonth && (
                <div className="mt-0.5 space-y-0.5">
                  {day.totalIncome > 0 && (
                    <div className="flex items-center gap-0.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-safe shrink-0" />
                      <span className="text-[9px] text-safe font-medium truncate">
                        +{sym}{day.totalIncome >= 1000 ? `${(day.totalIncome / 1000).toFixed(0)}k` : day.totalIncome.toLocaleString()}
                      </span>
                    </div>
                  )}
                  {day.totalExpense > 0 && (
                    <div className="flex items-center gap-0.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-risk shrink-0" />
                      <span className="text-[9px] text-muted-foreground font-medium truncate">
                        -{sym}{day.totalExpense >= 1000 ? `${(day.totalExpense / 1000).toFixed(0)}k` : day.totalExpense.toLocaleString()}
                      </span>
                    </div>
                  )}
                  {day.upcomingBills.length > 0 && (
                    <div className="flex items-center gap-0.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-chart-2 shrink-0 animate-pulse" />
                      <span className="text-[9px] text-chart-2 font-medium truncate">
                        {day.upcomingBills.length} bill{day.upcomingBills.length > 1 ? "s" : ""}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected day detail */}
      {selectedDay && (
        <Card className="border-primary/30 animate-in fade-in slide-in-from-top-2 duration-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" />
              {selectedDay.date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {selectedDay.transactions.map((tx) => {
              const isIncome = tx.amount > 0;
              return (
                <div key={tx.id} className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-accent">
                  <div className="flex items-center gap-2">
                    <div className={`h-6 w-6 rounded-full flex items-center justify-center ${isIncome ? "bg-safe/15 text-safe" : "bg-muted text-muted-foreground"}`}>
                      {isIncome ? <ArrowDownRight className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                    </div>
                    <div>
                      <p className="text-xs font-medium">{tx.description}</p>
                      <p className="text-[10px] text-muted-foreground">{tx.category}</p>
                    </div>
                  </div>
                  <span className={`text-xs font-mono font-medium ${isIncome ? "text-safe" : ""}`}>
                    {tx.amount > 0 ? "+" : ""}{sym}{Math.abs(tx.amount).toLocaleString()}
                  </span>
                </div>
              );
            })}

            {selectedDay.upcomingBills.map((bill) => (
              <div key={bill.id} className="flex items-center justify-between py-1.5 px-2 rounded-md bg-chart-2/5 border border-chart-2/20">
                <div className="flex items-center gap-2">
                  <div className="h-6 w-6 rounded-full flex items-center justify-center bg-chart-2/15 text-chart-2">
                    <Repeat className="h-3 w-3" />
                  </div>
                  <div>
                    <p className="text-xs font-medium">{bill.description}</p>
                    <p className="text-[10px] text-chart-2">Upcoming • {bill.category}</p>
                  </div>
                </div>
                <span className="text-xs font-mono font-medium text-chart-2">
                  -{sym}{Math.abs(bill.amount).toLocaleString()}
                </span>
              </div>
            ))}

            {selectedDay.transactions.length === 0 && selectedDay.upcomingBills.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-2">No activity this day.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
