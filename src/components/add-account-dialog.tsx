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
import type { Account } from "@/lib/types";
import { Plus } from "lucide-react";

const ACCOUNT_TYPES: { value: Account["type"]; label: string }[] = [
  { value: "checking", label: "Salary Account" },
  { value: "savings", label: "Savings" },
  { value: "credit", label: "Credit Card" },
  { value: "investment", label: "Investment" },
  { value: "loan", label: "Loan" },
  { value: "cash", label: "Cash" },
];

export function AddAccountDialog({ children }: { children?: React.ReactNode }) {
  const { addAccount, currency } = useData();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [type, setType] = useState<Account["type"]>("checking");
  const [balance, setBalance] = useState("");

  function reset() {
    setName("");
    setInstitution("");
    setType("checking");
    setBalance("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numBalance = parseFloat(balance);
    if (!name.trim() || !institution.trim() || isNaN(numBalance)) return;

    addAccount({
      name: name.trim(),
      institution: institution.trim(),
      type,
      balance: type === "credit" || type === "loan" ? -Math.abs(numBalance) : numBalance,
    });
    reset();
    setOpen(false);
  }

  return (
    <>
      {children ? (
        <div role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true); } }} className="cursor-pointer">{children}</div>
      ) : (
        <Button className="gap-2" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Add Account
        </Button>
      )}
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Add Account</DialogTitle>
          <DialogDescription>
            Add a new bank account, credit card, or investment account.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Account Name <span className="text-risk">*</span></label>
            <Input
              placeholder="e.g. Salary Account"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Institution <span className="text-risk">*</span></label>
            <Input
              placeholder="e.g. Chase, Ally, Fidelity"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              maxLength={60}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Type <span className="text-risk">*</span></label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as Account["type"])}
                className="flex h-9 w-full rounded-md border border-input bg-popover text-popover-foreground px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Balance ({currency.symbol}) <span className="text-risk">*</span></label>
              <Input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Add Account</Button>
          </div>
        </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
