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
import { ConfirmDeleteDialog, useConfirmDelete } from "@/components/confirm-delete-dialog";
import { EXPENSE_CATEGORIES, type TransactionCategory } from "@/lib/types";
import { Plus, CalendarClock, Trash2, Pause, Play } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function RecurringTemplatesDialog() {
  const { accounts, recurringTemplates, addTemplate, updateTemplate, deleteTemplate, currency } =
    useData();
  const [open, setOpen] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const { state: delState, confirmDelete, close: closeDelete } = useConfirmDelete();

  // Form state
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<TransactionCategory>("Other");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [dayOfMonth, setDayOfMonth] = useState("1");

  function resetForm() {
    setDescription("");
    setAmount("");
    setCategory("Other");
    setAccountId(accounts[0]?.id ?? "");
    setDayOfMonth("1");
    setShowForm(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    const numDay = parseInt(dayOfMonth);
    if (!description.trim() || isNaN(numAmount) || numAmount <= 0 || !accountId) return;

    addTemplate({
      description: description.trim(),
      amount: numAmount,
      category,
      accountId,
      dayOfMonth: Math.min(Math.max(numDay || 1, 1), 28),
      isActive: true,
    });
    resetForm();
  }

  const activeCount = recurringTemplates.filter((t) => t.isActive).length;
  const monthlyTotal = recurringTemplates
    .filter((t) => t.isActive)
    .reduce((s, t) => s + t.amount, 0);

  return (
    <>
      <Button variant="outline" className="gap-2" onClick={() => setOpen(true)}>
        <CalendarClock className="h-4 w-4" /> Recurring
      </Button>

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm(); }}>
        <DialogContent className="sm:max-w-[540px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5" />
              Recurring Templates
            </DialogTitle>
            <DialogDescription>
              Set up recurring bills and expenses. Transactions are generated each month.
            </DialogDescription>
          </DialogHeader>

          {/* Summary */}
          {recurringTemplates.length > 0 && (
            <div className="flex gap-3">
              <div className="rounded-lg border px-3 py-2 text-center flex-1">
                <div className="text-lg font-semibold font-mono">{activeCount}</div>
                <div className="text-xs text-muted-foreground">Active</div>
              </div>
              <div className="rounded-lg border border-risk/30 bg-risk/15 px-3 py-2 text-center flex-1">
                <div className="text-lg font-semibold font-mono text-risk">
                  {currency.symbol}{monthlyTotal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                </div>
                <div className="text-xs text-muted-foreground">Monthly</div>
              </div>
            </div>
          )}

          {/* Template list */}
          <div className="space-y-2">
            <AnimatePresence>
              {recurringTemplates.map((tmpl) => {
                const acct = accounts.find((a) => a.id === tmpl.accountId);
                return (
                  <motion.div
                    key={tmpl.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className={`flex items-center gap-3 rounded-lg border p-3 transition-colors ${
                      tmpl.isActive ? "" : "opacity-50"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{tmpl.description}</span>
                        <span className="text-xs rounded-full bg-muted px-2 py-0.5">{tmpl.category}</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Day {tmpl.dayOfMonth} · {acct?.name || "Unknown"} ·{" "}
                        <span className="font-mono text-risk">
                          {currency.symbol}{tmpl.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => updateTemplate(tmpl.id, { isActive: !tmpl.isActive })}
                        className="rounded-md p-1.5 hover:bg-muted transition-colors"
                        title={tmpl.isActive ? "Pause" : "Resume"}
                      >
                        {tmpl.isActive ? (
                          <Pause className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                          <Play className="h-3.5 w-3.5 text-safe" />
                        )}
                      </button>
                      <button
                        onClick={() => confirmDelete("Delete Template", `Delete recurring "${tmpl.description}"? It will no longer auto-generate.`, () => deleteTemplate(tmpl.id))}
                        className="rounded-md p-1.5 hover:bg-risk/10 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-risk" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {recurringTemplates.length === 0 && !showForm && (
              <div className="text-center py-8 text-muted-foreground">
                <CalendarClock className="h-10 w-10 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No recurring templates yet</p>
                <p className="text-xs mt-1">Add your regular bills and subscriptions</p>
              </div>
            )}
          </div>

          {/* Add form toggle */}
          {!showForm ? (
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => setShowForm(true)}
            >
              <Plus className="h-4 w-4" /> Add Template
            </Button>
          ) : (
            <motion.form
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={handleSubmit}
              className="space-y-4 rounded-lg border p-4 bg-muted/30"
            >
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Description <span className="text-risk">*</span></label>
                <Input
                  placeholder="e.g. Netflix, Rent, Phone bill"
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
                  <label className="text-sm font-medium">Day of Month <span className="text-risk">*</span></label>
                  <Input
                    type="number"
                    min="1"
                    max="28"
                    value={dayOfMonth}
                    onChange={(e) => setDayOfMonth(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Category <span className="text-risk">*</span></label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                    className="flex h-9 w-full rounded-md border border-input bg-popover text-popover-foreground px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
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
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancel
                </Button>
                <Button type="submit">Add Template</Button>
              </div>
            </motion.form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog state={delState} onClose={closeDelete} />
    </>
  );
}
