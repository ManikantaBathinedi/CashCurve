"use client";

import { useState, useEffect } from "react";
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
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Transaction, type TransactionCategory, dateInputToISO } from "@/lib/types";

export function EditTransactionDialog({
  transaction,
  open,
  onOpenChange,
}: {
  transaction: Transaction;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { accounts, updateTransaction, currency } = useData();
  const [isIncome, setIsIncome] = useState(transaction.amount > 0);
  const [description, setDescription] = useState(transaction.description);
  const [amount, setAmount] = useState(String(Math.abs(transaction.amount)));
  const [category, setCategory] = useState<TransactionCategory>(transaction.category);
  const [accountId, setAccountId] = useState(transaction.accountId);
  const [date, setDate] = useState(new Date(transaction.date).toISOString().split("T")[0]);
  const [isRecurring, setIsRecurring] = useState(transaction.isRecurring);

  useEffect(() => {
    if (!open) return;
    const inc = transaction.amount > 0;
    setIsIncome(inc);
    setDescription(transaction.description);
    setAmount(String(Math.abs(transaction.amount)));
    setCategory(transaction.category);
    setAccountId(transaction.accountId);
    setDate(new Date(transaction.date).toISOString().split("T")[0]);
    setIsRecurring(transaction.isRecurring);
  }, [transaction, open]);

  const categories: TransactionCategory[] = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!description.trim() || isNaN(numAmount) || numAmount <= 0) return;

    updateTransaction(transaction.id, {
      description: description.trim(),
      amount: isIncome ? numAmount : -numAmount,
      category,
      accountId,
      date: dateInputToISO(date),
      isRecurring,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Edit Transaction</DialogTitle>
          <DialogDescription>
            Update the details of this {isIncome ? "income" : "expense"} transaction.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setIsIncome(false); setCategory(EXPENSE_CATEGORIES[0]); }}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${!isIncome ? "bg-risk/15 text-risk ring-1 ring-risk/30" : "bg-muted text-muted-foreground"}`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => { setIsIncome(true); setCategory(INCOME_CATEGORIES[0]); }}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${isIncome ? "bg-safe/15 text-safe ring-1 ring-safe/30" : "bg-muted text-muted-foreground"}`}
            >
              Income
            </button>
          </div>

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

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Category <span className="text-risk">*</span></label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TransactionCategory)}
              className="flex h-9 w-full rounded-md border border-input bg-popover text-popover-foreground px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Account <span className="text-risk">*</span></label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-popover text-popover-foreground px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name} — {a.institution}</option>
              ))}
            </select>
          </div>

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
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
