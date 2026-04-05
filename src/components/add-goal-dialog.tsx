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
import type { Goal } from "@/lib/types";
import { Plus } from "lucide-react";

const GOAL_COLORS: { value: Goal["color"]; label: string; cls: string }[] = [
  { value: "safe", label: "Green", cls: "bg-safe" },
  { value: "chart-2", label: "Indigo", cls: "bg-chart-2" },
  { value: "chart-4", label: "Purple", cls: "bg-chart-4" },
  { value: "caution", label: "Amber", cls: "bg-caution" },
  { value: "risk", label: "Rose", cls: "bg-risk" },
];

const ICONS = [
  "CheckCircle2",
  "Plane",
  "Laptop",
  "Home",
  "Car",
  "GraduationCap",
  "Heart",
  "Briefcase",
  "Gem",
  "Target",
];

export function AddGoalDialog({ children }: { children?: React.ReactNode }) {
  const { addGoal, currency } = useData();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [monthlyContribution, setMonthlyContribution] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [color, setColor] = useState<Goal["color"]>("safe");
  const [icon, setIcon] = useState("Target");

  function reset() {
    setName("");
    setTargetAmount("");
    setMonthlyContribution("");
    setTargetDate("");
    setColor("safe");
    setIcon("Target");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const target = parseFloat(targetAmount);
    const monthly = parseFloat(monthlyContribution);
    if (!name.trim() || isNaN(target) || target <= 0 || isNaN(monthly) || monthly <= 0) return;

    addGoal({
      name: name.trim(),
      icon,
      targetAmount: target,
      currentAmount: 0,
      monthlyContribution: monthly,
      targetDate: targetDate
        ? new Date(targetDate).toISOString()
        : new Date(Date.now() + Math.ceil(target / monthly) * 30 * 86400000).toISOString(),
      color,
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
          <Plus className="h-4 w-4" /> New Goal
        </Button>
      )}
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>New Savings Goal</DialogTitle>
          <DialogDescription>
            Set a target and we&apos;ll track your progress over time.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Goal Name <span className="text-risk">*</span></label>
            <Input
              placeholder="e.g. Emergency Fund"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Target ({currency.symbol}) <span className="text-risk">*</span></label>
              <Input
                type="number"
                min="1"
                step="1"
                placeholder="10000"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Monthly ({currency.symbol}) <span className="text-risk">*</span></label>
              <Input
                type="number"
                min="1"
                step="1"
                placeholder="500"
                value={monthlyContribution}
                onChange={(e) => setMonthlyContribution(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Target Date (optional)</label>
            <Input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>

          {/* Color picker */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Color</label>
            <div className="flex gap-2">
              {GOAL_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  className={`h-8 w-8 rounded-full ${c.cls} transition-all ${
                    color === c.value
                      ? "ring-2 ring-offset-2 ring-offset-background ring-primary scale-110"
                      : "opacity-60 hover:opacity-100"
                  }`}
                  title={c.label}
                  aria-label={`Color: ${c.label}`}
                />
              ))}
            </div>
          </div>

          {/* Icon picker */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Icon</label>
            <select
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-popover text-popover-foreground px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {ICONS.map((i) => (
                <option key={i} value={i}>
                  {i.replace(/([A-Z])/g, " $1").trim()}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Create Goal</Button>
          </div>
        </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
