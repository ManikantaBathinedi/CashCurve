"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useData } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Banknote,
  Bell,
  CalendarCheck,
  Check,
  Clock,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Notification {
  id: string;
  type: "salary" | "bill-due" | "bill-reminder" | "cc-payment";
  title: string;
  description: string;
  templateId?: string;
  amount?: number;
  accountId?: string;
}

const DISMISSED_KEY = "cashcurve-dismissed-notifications";

function getDismissedToday(): Set<string> {
  try {
    const stored = localStorage.getItem(DISMISSED_KEY);
    if (!stored) return new Set();
    const { date, ids } = JSON.parse(stored);
    if (date === new Date().toISOString().slice(0, 10)) {
      return new Set(ids);
    }
    return new Set();
  } catch {
    return new Set();
  }
}

function dismissForToday(id: string) {
  const current = getDismissedToday();
  current.add(id);
  localStorage.setItem(
    DISMISSED_KEY,
    JSON.stringify({ date: new Date().toISOString().slice(0, 10), ids: [...current] })
  );
}

export function NotificationBanner() {
  const {
    salarySettings,
    recurringTemplates,
    hasLoggedIncomeThisMonth,
    addTransaction,
    currency,
    accounts,
    reminderSettings,
  } = useData();

  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [salaryDialogOpen, setSalaryDialogOpen] = useState(false);
  const [salaryAmount, setSalaryAmount] = useState("");
  const [billDialogOpen, setBillDialogOpen] = useState(false);
  const [activeBill, setActiveBill] = useState<Notification | null>(null);

  useEffect(() => {
    setDismissed(getDismissedToday());
  }, []);

  const today = new Date();
  const todayDay = today.getDate();
  const tomorrowDay = todayDay + 1;

  const notifications = useMemo(() => {
    if (!reminderSettings.enabled) return [];

    const notifs: Notification[] = [];

    // Salary day notification
    if (
      salarySettings.enabled &&
      salarySettings.dayOfMonth === todayDay &&
      !hasLoggedIncomeThisMonth
    ) {
      notifs.push({
        id: `salary-${today.toISOString().slice(0, 7)}`,
        type: "salary",
        title: "Salary Day!",
        description: `It's the ${todayDay}${todayDay === 1 ? "st" : todayDay === 2 ? "nd" : todayDay === 3 ? "rd" : "th"} — please enter your salary for this month.`,
        amount: salarySettings.amount,
      });
    }

    // Recurring bill reminders
    const activeTemplates = recurringTemplates.filter((t) => t.isActive);
    for (const tmpl of activeTemplates) {
      if (tmpl.dayOfMonth === todayDay) {
        notifs.push({
          id: `bill-due-${tmpl.id}-${today.toISOString().slice(0, 7)}`,
          type: "bill-due",
          title: `${tmpl.description} is due today`,
          description: `${currency.symbol}${Math.abs(tmpl.amount).toLocaleString()} — ${tmpl.category}. Has this been paid?`,
          templateId: tmpl.id,
          amount: tmpl.amount,
          accountId: tmpl.accountId,
        });
      } else if (tmpl.dayOfMonth === tomorrowDay) {
        notifs.push({
          id: `bill-reminder-${tmpl.id}-${today.toISOString().slice(0, 7)}`,
          type: "bill-reminder",
          title: `${tmpl.description} is due tomorrow`,
          description: `${currency.symbol}${Math.abs(tmpl.amount).toLocaleString()} — ${tmpl.category}. Due on the ${tmpl.dayOfMonth}${tmpl.dayOfMonth === 1 ? "st" : tmpl.dayOfMonth === 2 ? "nd" : tmpl.dayOfMonth === 3 ? "rd" : "th"}.`,
          templateId: tmpl.id,
          amount: tmpl.amount,
          accountId: tmpl.accountId,
        });
      }
    }

    // Credit card payment due reminders
    const creditAccounts = accounts.filter((a) => a.type === "credit" && a.paymentDueDay);
    for (const cc of creditAccounts) {
      const dueDay = cc.paymentDueDay!;
      if (dueDay === todayDay) {
        notifs.push({
          id: `cc-due-${cc.id}-${today.toISOString().slice(0, 7)}`,
          type: "cc-payment",
          title: `💳 ${cc.name} payment due today!`,
          description: `Pay your credit card bill to avoid interest charges. Outstanding: ${currency.symbol}${Math.abs(cc.balance).toLocaleString()}`,
          amount: Math.abs(cc.balance),
          accountId: cc.id,
        });
      } else if (dueDay === tomorrowDay) {
        notifs.push({
          id: `cc-reminder-${cc.id}-${today.toISOString().slice(0, 7)}`,
          type: "cc-payment",
          title: `💳 ${cc.name} payment due tomorrow`,
          description: `Don't forget to pay your credit card bill by the ${dueDay}${dueDay === 1 ? "st" : dueDay === 2 ? "nd" : dueDay === 3 ? "rd" : "th"} to avoid interest. Outstanding: ${currency.symbol}${Math.abs(cc.balance).toLocaleString()}`,
          amount: Math.abs(cc.balance),
          accountId: cc.id,
        });
      }
    }

    return notifs;
  }, [salarySettings, recurringTemplates, hasLoggedIncomeThisMonth, todayDay, tomorrowDay, today, currency.symbol, reminderSettings.enabled, accounts]);

  const visibleNotifications = notifications.filter((n) => !dismissed.has(n.id));

  const handleDismiss = useCallback((id: string) => {
    dismissForToday(id);
    setDismissed((prev) => new Set([...prev, id]));
  }, []);

  const handleSalarySave = useCallback(() => {
    const amount = parseFloat(salaryAmount);
    if (isNaN(amount) || amount <= 0) return;
    const primaryAccount = accounts.find((a) => a.type === "checking") ?? accounts[0];
    if (!primaryAccount) return;
    addTransaction({
      accountId: primaryAccount.id,
      date: new Date().toISOString(),
      description: "Salary",
      amount: amount,
      category: "Salary",
      isRecurring: true,
    });
    const salaryNotifId = `salary-${new Date().toISOString().slice(0, 7)}`;
    handleDismiss(salaryNotifId);
    setSalaryDialogOpen(false);
    setSalaryAmount("");
  }, [salaryAmount, accounts, addTransaction, handleDismiss]);

  const handleBillPaid = useCallback(() => {
    if (!activeBill || !activeBill.accountId) return;
    addTransaction({
      accountId: activeBill.accountId,
      date: new Date().toISOString(),
      description: activeBill.title.replace(" is due today", ""),
      amount: -(activeBill.amount ? Math.abs(activeBill.amount) : 0),
      category: recurringTemplates.find((t) => t.id === activeBill.templateId)?.category ?? "Other",
      isRecurring: true,
    });
    handleDismiss(activeBill.id);
    setBillDialogOpen(false);
    setActiveBill(null);
  }, [activeBill, addTransaction, handleDismiss, recurringTemplates]);

  const handleBillLater = useCallback(() => {
    // Just close dialog — notification stays until they interact again or day resets
    setBillDialogOpen(false);
    setActiveBill(null);
  }, []);

  const handleBillRemove = useCallback(() => {
    if (!activeBill) return;
    handleDismiss(activeBill.id);
    setBillDialogOpen(false);
    setActiveBill(null);
  }, [activeBill, handleDismiss]);

  if (visibleNotifications.length === 0) return null;

  return (
    <>
      <div className="space-y-2 mb-4">
        <AnimatePresence>
          {visibleNotifications.map((notif) => (
            <motion.div
              key={notif.id}
              initial={{ opacity: 0, y: -10, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -10, height: 0 }}
              className={`rounded-xl border px-4 py-3 flex items-center gap-3 ${
                notif.type === "salary"
                  ? "bg-safe/10 border-safe/20"
                  : notif.type === "bill-due"
                    ? "bg-caution/10 border-caution/20"
                    : "bg-chart-2/10 border-chart-2/20"
              }`}
            >
              <div
                className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                  notif.type === "salary"
                    ? "bg-safe/20"
                    : notif.type === "bill-due"
                      ? "bg-caution/20"
                      : "bg-chart-2/20"
                }`}
              >
                {notif.type === "salary" ? (
                  <Banknote className="h-4 w-4 text-safe" />
                ) : notif.type === "bill-due" ? (
                  <CalendarCheck className="h-4 w-4 text-caution" />
                ) : (
                  <Bell className="h-4 w-4 text-chart-2" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{notif.title}</p>
                <p className="text-xs text-muted-foreground">{notif.description}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {notif.type === "salary" ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setSalaryAmount(String(notif.amount || ""));
                      setSalaryDialogOpen(true);
                    }}
                    className="gap-1 text-xs"
                  >
                    <Banknote className="h-3.5 w-3.5" /> Enter Salary
                  </Button>
                ) : notif.type === "bill-due" ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setActiveBill(notif);
                      setBillDialogOpen(true);
                    }}
                    className="gap-1 text-xs"
                  >
                    <Check className="h-3.5 w-3.5" /> Paid
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  onClick={() => handleDismiss(notif.id)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Salary Entry Dialog */}
      <Dialog open={salaryDialogOpen} onOpenChange={setSalaryDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-safe" /> Enter Salary
            </DialogTitle>
            <DialogDescription>
              Log your salary for this month. This will be added as income to your primary account.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">
                Amount ({currency.symbol})
              </label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={salaryAmount}
                onChange={(e) => setSalaryAmount(e.target.value)}
                placeholder="e.g. 80000"
                autoFocus
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => setSalaryDialogOpen(false)}
              >
                Later
              </Button>
              <Button onClick={handleSalarySave}>
                <Check className="h-4 w-4 mr-1.5" /> Add Salary
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bill Payment Dialog */}
      <Dialog open={billDialogOpen} onOpenChange={setBillDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarCheck className="h-5 w-5 text-caution" />{" "}
              {activeBill?.title}
            </DialogTitle>
            <DialogDescription>
              {activeBill?.description}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm">
              Has this been paid? Selecting &quot;Yes, Paid&quot; will create a
              transaction and deduct{" "}
              <span className="font-bold font-mono">
                {currency.symbol}
                {activeBill?.amount
                  ? Math.abs(activeBill.amount).toLocaleString()
                  : 0}
              </span>{" "}
              from your account.
            </p>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={handleBillRemove}
                className="text-muted-foreground"
              >
                <X className="h-3.5 w-3.5 mr-1" /> Dismiss
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleBillLater}
              >
                <Clock className="h-3.5 w-3.5 mr-1" /> Later
              </Button>
              <Button size="sm" onClick={handleBillPaid}>
                <Check className="h-3.5 w-3.5 mr-1" /> Yes, Paid
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
