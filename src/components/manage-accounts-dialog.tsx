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
import {
  Settings2,
  Plus,
  Pencil,
  Trash2,
  Wallet,
  PiggyBank,
  CreditCard,
  Landmark,
  LineChart,
  Banknote,
  AlertTriangle,
} from "lucide-react";

const ACCOUNT_TYPES: { value: Account["type"]; label: string }[] = [
  { value: "checking", label: "Checking" },
  { value: "savings", label: "Savings" },
  { value: "credit", label: "Credit Card" },
  { value: "investment", label: "Investment" },
  { value: "loan", label: "Loan" },
  { value: "cash", label: "Cash" },
];

const accountIcons: Record<string, typeof Wallet> = {
  checking: Wallet,
  savings: PiggyBank,
  credit: CreditCard,
  investment: LineChart,
  loan: Landmark,
  cash: Banknote,
};

type View = "list" | "add" | "edit" | "confirm-delete";

export function ManageAccountsDialog() {
  const { accounts: allAccounts, transactions, addAccount, updateAccount, deleteAccount, currency } = useData();
  // Hide loan-type accounts — managed in Loans page
  const accounts = allAccounts.filter((a) => a.type !== "loan");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("list");
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [type, setType] = useState<Account["type"]>("checking");
  const [balance, setBalance] = useState("");
  const [billingDay, setBillingDay] = useState("");
  const [paymentDueDay, setPaymentDueDay] = useState("");

  function resetForm() {
    setName("");
    setInstitution("");
    setType("checking");
    setBalance("");
    setBillingDay("");
    setPaymentDueDay("");
    setEditId(null);
    setDeleteId(null);
  }

  function openAdd() {
    resetForm();
    setView("add");
  }

  function openEdit(account: Account) {
    setEditId(account.id);
    setName(account.name);
    setInstitution(account.institution);
    setType(account.type);
    // Show the computed (displayed) balance — that IS the current balance
    setBalance(String(account.type === "credit" || account.type === "loan" ? Math.abs(account.balance) : account.balance));
    setBillingDay(account.billingDay ? String(account.billingDay) : "");
    setPaymentDueDay(account.paymentDueDay ? String(account.paymentDueDay) : "");
    setView("edit");
  }

  function openConfirmDelete(id: string) {
    setDeleteId(id);
    setView("confirm-delete");
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const num = parseFloat(balance);
    if (!name.trim() || !institution.trim() || isNaN(num)) return;
    addAccount({
      name: name.trim(),
      institution: institution.trim(),
      type,
      balance: type === "credit" || type === "loan" ? -Math.abs(num) : num,
      ...(type === "credit" && billingDay ? { billingDay: parseInt(billingDay) } : {}),
      ...(type === "credit" && paymentDueDay ? { paymentDueDay: parseInt(paymentDueDay) } : {}),
    });
    resetForm();
    setView("list");
  }

  function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    const num = parseFloat(balance);
    if (!editId || !name.trim() || !institution.trim() || isNaN(num)) return;
    updateAccount(editId, {
      name: name.trim(),
      institution: institution.trim(),
      type,
      balance: type === "credit" || type === "loan" ? -Math.abs(num) : num,
      balanceUpdatedAt: new Date().toISOString(), // reset — only future txns affect this
      billingDay: type === "credit" && billingDay ? parseInt(billingDay) : undefined,
      paymentDueDay: type === "credit" && paymentDueDay ? parseInt(paymentDueDay) : undefined,
    });
    resetForm();
    setView("list");
  }

  function handleDelete() {
    if (!deleteId) return;
    deleteAccount(deleteId);
    setDeleteId(null);
    setView("list");
  }

  const deleteTarget = accounts.find((a) => a.id === deleteId);
  const sym = currency.symbol;

  return (
    <>
      <Button className="gap-2" onClick={() => { setView("list"); setOpen(true); }}>
        <Settings2 className="h-4 w-4" /> Manage Accounts
      </Button>

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { resetForm(); setView("list"); } }}>
        <DialogContent className="sm:max-w-[500px]">
          {/* ── List view ── */}
          {view === "list" && (
            <>
              <DialogHeader>
                <DialogTitle>Manage Accounts</DialogTitle>
                <DialogDescription>
                  Add, edit, or remove your financial accounts.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 pt-2 max-h-[360px] overflow-y-auto">
                {accounts.map((account) => {
                  const Icon = accountIcons[account.type] ?? Wallet;
                  return (
                    <div
                      key={account.id}
                      className="group flex items-center gap-3 rounded-lg border border-border/50 px-3 py-3 transition-colors hover:bg-accent/50"
                    >
                      <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{account.name}</p>
                        <p className="text-xs text-muted-foreground">{account.institution} • {account.type}</p>
                      </div>
                      <span className={`text-sm font-mono font-medium shrink-0 ${account.balance >= 0 ? "text-safe" : "text-risk"}`}>
                        {account.balance < 0 ? "-" : ""}{sym}{Math.abs(account.balance).toLocaleString()}
                      </span>
                      <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                        <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-7 sm:w-7 text-muted-foreground hover:text-foreground" onClick={() => openEdit(account)} aria-label="Edit account">
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-7 sm:w-7 text-muted-foreground hover:text-risk" onClick={() => openConfirmDelete(account.id)} aria-label="Delete account">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {accounts.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">No accounts yet.</p>
                )}
              </div>
              <div className="flex justify-end pt-2">
                <Button onClick={openAdd} className="gap-2">
                  <Plus className="h-4 w-4" /> Add Account
                </Button>
              </div>
            </>
          )}

          {/* ── Add / Edit form ── */}
          {(view === "add" || view === "edit") && (
            <>
              <DialogHeader>
                <DialogTitle>{view === "add" ? "Add Account" : "Edit Account"}</DialogTitle>
                <DialogDescription>
                  {view === "add" ? "Add a new bank account, card, or investment." : "Update account details."}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={view === "add" ? handleAdd : handleEdit} className="space-y-5 pt-2">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Account Name <span className="text-risk">*</span></label>
                  <Input placeholder="e.g. Main Checking" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Institution <span className="text-risk">*</span></label>
                  <Input placeholder="e.g. Chase, Ally" value={institution} onChange={(e) => setInstitution(e.target.value)} maxLength={60} required />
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
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Current Balance ({sym}) <span className="text-risk">*</span></label>
                    <Input type="number" step="0.01" placeholder="0.00" value={balance} onChange={(e) => setBalance(e.target.value)} required />
                  </div>
                </div>
                {type === "credit" && (
                  <p className="text-xs text-caution flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Enter the amount you owe. This will be tracked as a liability (negative balance).
                  </p>
                )}
                {type === "credit" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Bill Generation Day</label>
                      <Input type="number" min={1} max={28} placeholder="e.g. 15" value={billingDay} onChange={(e) => setBillingDay(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Payment Due Day</label>
                      <Input type="number" min={1} max={28} placeholder="e.g. 5" value={paymentDueDay} onChange={(e) => setPaymentDueDay(e.target.value)} />
                    </div>
                    <p className="col-span-2 text-[11px] text-muted-foreground -mt-1">
                      We&apos;ll remind you before payment is due to avoid interest charges.
                    </p>
                  </div>
                )}
                <p className="text-[11px] text-muted-foreground">
                  Enter your actual current balance. Future transactions you add will update this balance automatically.
                </p>
                <div className="flex justify-between pt-2">
                  <Button type="button" variant="ghost" onClick={() => { resetForm(); setView("list"); }}>
                    ← Back
                  </Button>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => { resetForm(); setView("list"); }}>
                      Cancel
                    </Button>
                    <Button type="submit">{view === "add" ? "Add Account" : "Save Changes"}</Button>
                  </div>
                </div>
              </form>
            </>
          )}

          {/* ── Confirm delete ── */}
          {view === "confirm-delete" && deleteTarget && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-risk">
                  <AlertTriangle className="h-5 w-5" />
                  Delete Account
                </DialogTitle>
                <DialogDescription>
                  This action cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <div className="py-4">
                <div className="flex items-center gap-3 rounded-lg border border-risk/20 bg-risk/10 px-4 py-3">
                  <div className="h-9 w-9 rounded-lg bg-risk/10 flex items-center justify-center shrink-0">
                    {(() => { const Icon = accountIcons[deleteTarget.type] ?? Wallet; return <Icon className="h-4 w-4 text-risk" />; })()}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{deleteTarget.name}</p>
                    <p className="text-xs text-muted-foreground">{deleteTarget.institution} • {sym}{Math.abs(deleteTarget.balance).toLocaleString()}</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mt-3">
                  Are you sure you want to delete this account? Transactions linked to this account will remain.
                </p>
              </div>
              <div className="flex justify-between">
                <Button variant="ghost" onClick={() => { setDeleteId(null); setView("list"); }}>
                  ← Back
                </Button>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => { setDeleteId(null); setView("list"); }}>
                    Cancel
                  </Button>
                  <Button variant="destructive" onClick={handleDelete}>
                    Delete Account
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
