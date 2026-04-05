"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useData } from "@/lib/store";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type TransactionCategory, localToday, dateInputToISO } from "@/lib/types";
import { Plus, ArrowUpRight, ArrowDownRight } from "lucide-react";

export function AddTransactionDialog({ children }: { children?: React.ReactNode }) {
  const { accounts, addTransaction, currency } = useData();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"income" | "expense">("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<TransactionCategory>("Other");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [date, setDate] = useState(localToday());
  const [isRecurring, setIsRecurring] = useState(false);

  function reset() {
    setType("expense");
    setDescription("");
    setAmount("");
    setCategory("Other");
    setAccountId(accounts[0]?.id ?? "");
    setDate(localToday());
    setIsRecurring(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!description.trim() || isNaN(numAmount) || numAmount <= 0 || !accountId) return;

    addTransaction({
      accountId,
      date: dateInputToISO(date),
      description: description.trim(),
      amount: type === "income" ? numAmount : -numAmount,
      category,
      isRecurring,
    });
    reset();
    setOpen(false);
  }

  const categories: TransactionCategory[] =
    type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <>
      {children ? (
        <div role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true); } }} className="cursor-pointer">{children}</div>
      ) : (
        <Button className="gap-2" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Add Transaction
        </Button>
      )}
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Add Transaction</DialogTitle>
          <DialogDescription>
            Record a new income or expense transaction.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          {/* Income / Expense toggle */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setType("income"); setCategory("Salary"); }}
              className={`flex-1 flex items-center justify-center gap-2 rounded-lg border py-3 text-sm font-medium transition-all ${
                type === "income"
                  ? "border-safe bg-safe/10 text-safe"
                  : "border-border hover:bg-accent"
              }`}
              aria-pressed={type === "income"}
            >
              <ArrowDownRight className="h-4 w-4" /> Income
            </button>
            <button
              type="button"
              onClick={() => { setType("expense"); setCategory("Other"); }}
              className={`flex-1 flex items-center justify-center gap-2 rounded-lg border py-3 text-sm font-medium transition-all ${
                type === "expense"
                  ? "border-risk bg-risk/10 text-risk"
                  : "border-border hover:bg-accent"
              }`}
              aria-pressed={type === "expense"}
            >
              <ArrowUpRight className="h-4 w-4" /> Expense
            </button>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Description <span className="text-risk">*</span></label>
            <Input
              placeholder="e.g. Grocery shopping"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={100}
              required
            />
          </div>

          {/* Amount + Date row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Amount ({currency.symbol}) <span className="text-risk">*</span></label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Date <span className="text-risk">*</span></label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Category */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Category <span className="text-risk">*</span></label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TransactionCategory)}
              className="flex h-9 w-full rounded-md border border-input bg-popover text-popover-foreground px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Account */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Account <span className="text-risk">*</span></label>
            {accounts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-2">No accounts yet. Add an account first.</p>
            ) : (
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-popover text-popover-foreground px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {a.institution}
                </option>
              ))}
            </select>
            )}
          </div>

          {/* Recurring toggle */}
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            <span className="text-sm">This is a recurring transaction</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={accounts.length === 0}>
              Add {type === "income" ? "Income" : "Expense"}
            </Button>
          </div>
        </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
