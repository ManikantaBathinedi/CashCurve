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
import type { InvestmentAssetClass } from "@/lib/types";
import { ASSET_CLASSES, localToday, dateInputToISO } from "@/lib/types";
import { Plus } from "lucide-react";

export function AddInvestmentDialog({ children }: { children?: React.ReactNode }) {
  const { addInvestment, currency } = useData();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [assetClass, setAssetClass] = useState<InvestmentAssetClass>("Stocks");
  const [units, setUnits] = useState("");
  const [buyPrice, setBuyPrice] = useState("");
  const [currentPrice, setCurrentPrice] = useState("");
  const [buyDate, setBuyDate] = useState(localToday());
  const [maturityDate, setMaturityDate] = useState("");
  const [monthlyContribution, setMonthlyContribution] = useState("");
  const [notes, setNotes] = useState("");

  function reset() {
    setName("");
    setAssetClass("Stocks");
    setUnits("");
    setBuyPrice("");
    setCurrentPrice("");
    setBuyDate(localToday());
    setMaturityDate("");
    setMonthlyContribution("");
    setNotes("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numUnits = parseFloat(units);
    const numBuy = parseFloat(buyPrice);
    const numCurrent = parseFloat(currentPrice);
    if (!name.trim() || isNaN(numUnits) || isNaN(numBuy) || isNaN(numCurrent) || numUnits <= 0 || numBuy <= 0 || numCurrent < 0) return;

    addInvestment({
      name: name.trim(),
      assetClass,
      units: numUnits,
      buyPrice: numBuy,
      currentPrice: numCurrent,
      buyDate: dateInputToISO(buyDate),
      maturityDate: maturityDate ? dateInputToISO(maturityDate) : undefined,
      monthlyContribution: monthlyContribution ? (parseFloat(monthlyContribution) || undefined) : undefined,
      notes: notes.trim() || undefined,
    });
    reset();
    setOpen(false);
  }

  const sym = currency.symbol;
  const showMaturity = assetClass === "Fixed Deposit" || assetClass === "Bonds";

  return (
    <>
      {children ? (
        <div role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true); } }} className="cursor-pointer">{children}</div>
      ) : (
        <Button className="gap-2" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Add Investment / Asset
        </Button>
      )}
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Add Investment / Asset</DialogTitle>
            <DialogDescription>
              Track stocks, mutual funds, gold, FDs, or physical assets like a house or car — even if they&apos;re under a loan.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Name <span className="text-risk">*</span></label>
              <Input
                placeholder="e.g. AAPL, SBI Bluechip, Gold 24K"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Asset Class <span className="text-risk">*</span></label>
              <select
                value={assetClass}
                onChange={(e) => setAssetClass(e.target.value as InvestmentAssetClass)}
                className="w-full rounded-lg border border-border bg-popover text-popover-foreground px-3 py-2 text-sm"
              >
                {ASSET_CLASSES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Units <span className="text-risk">*</span></label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="10"
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Buy Price ({sym}) <span className="text-risk">*</span></label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="150"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Current ({sym}) <span className="text-risk">*</span></label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="175"
                  value={currentPrice}
                  onChange={(e) => setCurrentPrice(e.target.value)}
                  required
                />
                {currentPrice === "0" && (
                  <p className="text-[11px] text-caution">Current price is 0 — is this correct?</p>
                )}
              </div>
            </div>
            <div className={`grid gap-3 ${showMaturity ? "grid-cols-2" : ""}`}>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Purchase Date <span className="text-risk">*</span></label>
                <Input
                  type="date"
                  value={buyDate}
                  onChange={(e) => setBuyDate(e.target.value)}
                />
              </div>
              {showMaturity && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Maturity Date</label>
                  <Input
                    type="date"
                    value={maturityDate}
                    onChange={(e) => setMaturityDate(e.target.value)}
                  />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Monthly SIP / Contribution ({sym}) <span className="text-muted-foreground font-normal">(optional)</span></label>
              <Input
                type="number"
                step="any"
                min="0"
                placeholder="e.g. 500"
                value={monthlyContribution}
                onChange={(e) => setMonthlyContribution(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">If set, this amount is deducted from your cash flow monthly.</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Notes <span className="text-muted-foreground font-normal">(optional)</span></label>
              <Input
                placeholder="Any extra detail..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={200}
              />
            </div>
            <Button type="submit" className="w-full">
              Add Investment / Asset
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
