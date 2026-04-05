"use client";

import { useState, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AnimatedNumber } from "@/components/animated-number";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import { useData } from "@/lib/store";
import { motion, AnimatePresence } from "framer-motion";
import {
  Car,
  Briefcase,
  MapPin,
  GraduationCap,
  Home,
  Plus,
  ArrowRight,
  Zap,
  ArrowUpRight,
  ArrowDownRight,
  X,
  Pencil,
  Gauge,
  Calendar,
  PiggyBank,
  ShieldAlert,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  Wallet,
  RotateCcw,
} from "lucide-react";

/* ── Types ── */
interface Scenario {
  id: string;
  label: string;
  icon: typeof Car;
  monthlyExpenseDelta: number;
  monthlyIncomeDelta: number;
  oneTimeCost: number;
}

/* ── Labeled Input component ── */
function LabeledInput({
  label,
  hint,
  value,
  onChange,
  prefix,
  suffix,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-muted-foreground">{label}</label>
        {hint && <span className="text-[10px] text-muted-foreground/60 truncate">{hint}</span>}
      </div>
      <div className="relative">
        {prefix && (
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-mono">
            {prefix}
          </span>
        )}
        <Input
          type="number"
          value={value}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
          className={`h-8 text-xs font-mono ${prefix ? "pl-7" : ""} ${suffix ? "pr-10" : ""}`}
        />
        {suffix && (
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground font-mono">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

/* ── Impact Metric Card ── */
function ImpactMetric({
  label,
  icon: Icon,
  current,
  projected,
  delta,
  deltaLabel,
  hint,
}: {
  label: string;
  icon: typeof Gauge;
  current: string;
  projected: string;
  delta: number;
  deltaLabel: string;
  hint?: string;
}) {
  const isPositive = delta >= 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border bg-card p-4 space-y-3"
    >
      <div className="flex items-center gap-2">
        <div className="h-8 w-8 rounded-lg bg-chart-2/10 flex items-center justify-center">
          <Icon className="h-4 w-4 text-chart-2" />
        </div>
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
          {label}
        </p>
      </div>
      <div className="flex items-end gap-3">
        <div>
          <p className="text-[10px] text-muted-foreground">Current</p>
          <p className="text-lg font-bold font-mono">{current}</p>
        </div>
        <ArrowRight className="h-4 w-4 text-muted-foreground mb-1" />
        <div>
          <p className="text-[10px] text-muted-foreground">After</p>
          <p className={`text-lg font-bold font-mono ${isPositive ? "text-safe" : "text-risk"}`}>
            {projected}
          </p>
        </div>
      </div>
      <div
        className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
          isPositive ? "bg-safe/10 text-safe" : "bg-risk/10 text-risk"
        }`}
      >
        {isPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
        {deltaLabel}
      </div>
      {hint && <p className="text-[10px] text-muted-foreground/70 leading-tight">{hint}</p>}
    </motion.div>
  );
}

/* ── Preset scenario templates ── */
const presetTemplates: { label: string; desc: string; icon: typeof Car; monthlyExpenseDelta: number; monthlyIncomeDelta: number; oneTimeCost: number }[] = [
  { label: "Buy a car", desc: "Auto loan + insurance", icon: Car, monthlyExpenseDelta: 450, monthlyIncomeDelta: 0, oneTimeCost: 5000 },
  { label: "Switch jobs", desc: "Higher salary, different commute", icon: Briefcase, monthlyExpenseDelta: 0, monthlyIncomeDelta: 1250, oneTimeCost: 0 },
  { label: "Move cities", desc: "New rent, new cost of living", icon: MapPin, monthlyExpenseDelta: 300, monthlyIncomeDelta: 0, oneTimeCost: 3000 },
  { label: "Go back to school", desc: "Tuition + part-time income", icon: GraduationCap, monthlyExpenseDelta: 1000, monthlyIncomeDelta: -2000, oneTimeCost: 2000 },
  { label: "Buy a house", desc: "Mortgage + maintenance", icon: Home, monthlyExpenseDelta: 300, monthlyIncomeDelta: 0, oneTimeCost: 35000 },
];

let nextId = 1;
function genId() { return `sc-${Date.now()}-${nextId++}`; }

export default function SimulatorPage() {
  const { runwayMonths, currentMonthNet, financialScore, currentMonthIncome, currentMonthExpenses, totalNetWorth, liquidBalance, spendableBalance, avgMonthlyExpenses, currency, accounts } = useData();
  const sym = currency.symbol;

  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showTimeline, setShowTimeline] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Builder form
  const [bName, setBName] = useState("");
  const [bExp, setBExp] = useState(0);
  const [bInc, setBInc] = useState(0);
  const [bUp, setBUp] = useState(0);

  const active = scenarios.find((s) => s.id === activeId) ?? null;

  const addPreset = useCallback((t: typeof presetTemplates[0]) => {
    const id = genId();
    setScenarios((p) => [...p, { id, label: t.label, icon: t.icon, monthlyExpenseDelta: t.monthlyExpenseDelta, monthlyIncomeDelta: t.monthlyIncomeDelta, oneTimeCost: t.oneTimeCost }]);
    setActiveId(id);
  }, []);

  const addCustom = useCallback(() => {
    if (!bName.trim()) return;
    const id = genId();
    setScenarios((p) => [...p, { id, label: bName.trim(), icon: Lightbulb, monthlyExpenseDelta: bExp, monthlyIncomeDelta: bInc, oneTimeCost: bUp }]);
    setActiveId(id);
    setShowBuilder(false);
    setBName(""); setBExp(0); setBInc(0); setBUp(0);
  }, [bName, bExp, bInc, bUp]);

  const removeScenario = useCallback((id: string) => {
    setScenarios((p) => p.filter((s) => s.id !== id));
    if (activeId === id) setActiveId(null);
    if (editingId === id) setEditingId(null);
  }, [activeId, editingId]);

  const updateScenario = useCallback((id: string, u: Partial<Scenario>) => {
    setScenarios((p) => p.map((s) => (s.id === id ? { ...s, ...u } : s)));
  }, []);

  // Projection
  const projection = useMemo(() => {
    if (!active) return null;
    const newIncome = currentMonthIncome + active.monthlyIncomeDelta;
    const newExpenses = currentMonthExpenses + active.monthlyExpenseDelta;
    const newNet = newIncome - newExpenses;
    const newNW = totalNetWorth - active.oneTimeCost;
    const newLiquid = spendableBalance - active.oneTimeCost;
    // Use avgMonthlyExpenses + delta for runway (matches store's formula)
    const newAvgExpenses = avgMonthlyExpenses + active.monthlyExpenseDelta;
    // Runway: if net cash flow is negative, runway = NW / monthly burn. If positive, NW / expenses (emergency buffer).
    const newRunway = newAvgExpenses > 0
      ? newNet < 0
        ? Math.round((Math.max(newLiquid, 0) / Math.abs(newNet)) * 10) / 10
        : Math.round((Math.max(newLiquid, 0) / newAvgExpenses) * 10) / 10
      : 999;
    const savRate = newIncome > 0 ? ((newIncome - newExpenses) / newIncome) * 100 : 0;
    // Match store's score formula: savings (40) + runway (30) + debt ratio (30)
    const scoreSavings = Math.min(savRate * 2, 40);
    const scoreRunway = Math.min(newRunway * 5, 30);
    const totalDebt = Math.abs(accounts.filter((a) => a.balance < 0).reduce((s, a) => s + a.balance, 0));
    const scoreDebtRatio = 30 - Math.min(totalDebt / (newIncome || 1), 1) * 30;
    const newScore = Math.round(Math.min(Math.max(scoreSavings + scoreRunway + scoreDebtRatio, 0), 100));

    const timeline: { month: string; netWorth: number; savings: number }[] = [];
    let rw = newNW;
    const now = new Date();
    for (let i = 1; i <= 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      rw += newNet;
      timeline.push({ month: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }), netWorth: rw, savings: newNet });
    }

    return {
      newNet, newRunway, newScore, newNW,
      scoreDelta: newScore - financialScore,
      runwayDelta: Math.round((newRunway - runwayMonths) * 10) / 10,
      netDelta: newNet - currentMonthNet,
      timeline,
      riskLevel: newRunway < 2 ? "high" as const : newRunway < 4 ? "medium" as const : "low" as const,
    };
  }, [active, currentMonthIncome, currentMonthExpenses, avgMonthlyExpenses, totalNetWorth, spendableBalance, financialScore, runwayMonths, currentMonthNet, accounts]);

  return (
    <StaggerContainer className="space-y-6">
      {/* Header */}
      <StaggerItem>
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">What-If Simulator</h1>
            <p className="text-muted-foreground mt-1">Model life decisions and see how they impact your finances over time.</p>
          </div>
          <Badge variant="outline" className="hidden sm:flex gap-1.5 border-chart-2/30 bg-chart-2/15 text-chart-2 px-3 py-1">
            <Zap className="h-3.5 w-3.5" /> Real-time projections
          </Badge>
        </div>
      </StaggerItem>

      {/* Current Baseline */}
      <StaggerItem>
        <Card className="bg-gradient-to-r from-chart-2/15 via-chart-2/8 to-transparent border-chart-2/20">
          <CardContent className="pt-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">Runway</p>
                <p className="text-xl font-bold font-mono mt-1"><AnimatedNumber value={runwayMonths} decimals={1} /> mo</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">Monthly Net</p>
                <p className={`text-xl font-bold font-mono mt-1 ${currentMonthNet >= 0 ? "text-safe" : "text-risk"}`}>
                  {currentMonthNet >= 0 ? "+" : ""}{sym}<AnimatedNumber value={Math.abs(currentMonthNet)} />
                </p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">Net Worth</p>
                <p className="text-xl font-bold font-mono mt-1">{sym}<AnimatedNumber value={totalNetWorth} /></p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">Health Score</p>
                <p className="text-xl font-bold font-mono mt-1"><AnimatedNumber value={financialScore} /><span className="text-xs text-muted-foreground font-normal">/100</span></p>
              </div>
            </div>
          </CardContent>
        </Card>
      </StaggerItem>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* ── Left panel: scenarios ── */}
        <div className="lg:col-span-2 space-y-4">
          <StaggerItem>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-base">Your Scenarios</CardTitle>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setShowBuilder(!showBuilder)}>
                  <Plus className="h-3.5 w-3.5" /> Custom
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {/* Builder */}
                <AnimatePresence>
                  {showBuilder && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="rounded-xl border-2 border-dashed border-chart-2/30 bg-chart-2/15 p-4 space-y-3 mb-3">
                        <p className="text-xs font-semibold text-chart-2">Build Your Scenario</p>
                        <Input placeholder="e.g. Start a side hustle" value={bName} onChange={(e) => setBName(e.target.value)} className="h-8 text-xs" />
                        <LabeledInput label="Extra monthly expenses" hint="e.g. loan, rent increase" value={bExp} onChange={setBExp} prefix={sym} suffix="/mo" />
                        <LabeledInput label="Monthly income change" hint="e.g. raise, side gig" value={bInc} onChange={setBInc} prefix={sym} suffix="/mo" />
                        <LabeledInput label="One-time upfront cost" hint="e.g. down payment" value={bUp} onChange={setBUp} prefix={sym} />
                        <div className="flex gap-2">
                          <Button size="sm" className="flex-1 text-xs" onClick={addCustom} disabled={!bName.trim()}>Add Scenario</Button>
                          <Button variant="ghost" size="sm" className="text-xs" onClick={() => setShowBuilder(false)}>Cancel</Button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Scenario list */}
                {scenarios.map((s) => {
                  const isActive = s.id === activeId;
                  const isEditing = s.id === editingId;
                  return (
                    <div key={s.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveId(isActive ? null : s.id)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActiveId(isActive ? null : s.id); } }}
                        className={`w-full group relative rounded-xl border p-3 text-left transition-all duration-200 hover:shadow-sm cursor-pointer ${isActive ? "border-chart-2 bg-chart-2/15 ring-1 ring-chart-2/30" : "hover:bg-accent"}`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${isActive ? "bg-chart-2/25" : "bg-chart-2/15 group-hover:bg-chart-2/25"}`}>
                            <s.icon className="h-4 w-4 text-chart-2" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{s.label}</p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              {s.monthlyExpenseDelta !== 0 && `+${sym}${s.monthlyExpenseDelta}/mo expenses`}
                              {s.monthlyExpenseDelta !== 0 && s.monthlyIncomeDelta !== 0 && " · "}
                              {s.monthlyIncomeDelta !== 0 && `${s.monthlyIncomeDelta > 0 ? "+" : ""}${sym}${s.monthlyIncomeDelta}/mo income`}
                              {s.oneTimeCost > 0 && ` · ${sym}${s.oneTimeCost.toLocaleString()} upfront`}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button onClick={(e) => { e.stopPropagation(); setEditingId(isEditing ? null : s.id); setActiveId(s.id); }} className="p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); removeScenario(s.id); }} className="p-2 rounded-md hover:bg-risk/10 text-muted-foreground hover:text-risk transition-colors">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Inline editor */}
                      <AnimatePresence>
                        {isEditing && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                            <div className="rounded-b-xl border border-t-0 p-3 space-y-3 bg-muted/30">
                              <LabeledInput label="Extra monthly expenses" value={s.monthlyExpenseDelta} onChange={(v) => updateScenario(s.id, { monthlyExpenseDelta: v })} prefix={sym} suffix="/mo" />
                              <LabeledInput label="Monthly income change" value={s.monthlyIncomeDelta} onChange={(v) => updateScenario(s.id, { monthlyIncomeDelta: v })} prefix={sym} suffix="/mo" />
                              <LabeledInput label="One-time upfront cost" value={s.oneTimeCost} onChange={(v) => updateScenario(s.id, { oneTimeCost: v })} prefix={sym} />
                              <Button variant="ghost" size="sm" className="text-xs w-full" onClick={() => setEditingId(null)}>Done editing</Button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}

                {scenarios.length === 0 && !showBuilder && (
                  <div className="text-center py-6 text-muted-foreground">
                    <Zap className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    <p className="text-xs font-medium">No scenarios yet</p>
                    <p className="text-[10px] mt-1">Pick a preset below or create a custom one.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </StaggerItem>

          {/* Presets */}
          <StaggerItem>
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Quick-add Presets</CardTitle></CardHeader>
              <CardContent className="space-y-1.5">
                {presetTemplates.map((t) => (
                  <button key={t.label} onClick={() => addPreset(t)} className="w-full group flex items-center gap-3 rounded-lg p-2.5 text-left transition-all hover:bg-accent">
                    <div className="h-8 w-8 rounded-lg bg-chart-2/15 flex items-center justify-center shrink-0 group-hover:bg-chart-2/25 transition-colors">
                      <t.icon className="h-4 w-4 text-chart-2" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{t.label}</p>
                      <p className="text-[10px] text-muted-foreground">{t.desc}</p>
                    </div>
                    <Plus className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                ))}
              </CardContent>
            </Card>
          </StaggerItem>
        </div>

        {/* ── Right panel: impact ── */}
        <div className="lg:col-span-3 space-y-4">
          <AnimatePresence mode="wait">
            {projection && active ? (
              <motion.div key={active.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
                {/* Risk banner */}
                <Card className={`border-l-4 ${projection.riskLevel === "high" ? "border-l-risk bg-risk/15" : projection.riskLevel === "medium" ? "border-l-caution bg-caution/15" : "border-l-safe bg-safe/15"}`}>
                  <CardContent className="py-4 flex items-center gap-3">
                    <ShieldAlert className={`h-5 w-5 ${projection.riskLevel === "high" ? "text-risk" : projection.riskLevel === "medium" ? "text-caution" : "text-safe"}`} />
                    <div>
                      <p className="text-sm font-medium">
                        {projection.riskLevel === "high" ? "High Risk — Runway drops below 2 months" : projection.riskLevel === "medium" ? "Moderate Impact — Runway stays 2–4 months" : "Low Risk — Finances remain healthy"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {active.label} changes monthly net by{" "}
                        <span className={`font-mono font-medium ${projection.netDelta >= 0 ? "text-safe" : "text-risk"}`}>
                          {projection.netDelta >= 0 ? "+" : ""}{sym}{projection.netDelta.toLocaleString()}
                        </span>
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Impact metrics */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <ImpactMetric label="Financial Score" icon={Gauge} current={`${financialScore}/100`} projected={`${projection.newScore}/100`} delta={projection.scoreDelta} deltaLabel={`${projection.scoreDelta >= 0 ? "+" : ""}${projection.scoreDelta} pts`} />
                  <ImpactMetric label="Runway" icon={Calendar} current={`${runwayMonths} mo`} projected={`${projection.newRunway} mo`} delta={projection.runwayDelta} deltaLabel={`${projection.runwayDelta >= 0 ? "+" : ""}${projection.runwayDelta} months`} hint="Months your savings cover if income stops" />
                  <ImpactMetric label="Monthly Cash Flow" icon={Wallet} current={`${currentMonthNet >= 0 ? "+" : "-"}${sym}${Math.abs(currentMonthNet).toLocaleString()}`} projected={`${projection.newNet >= 0 ? "+" : "-"}${sym}${Math.abs(projection.newNet).toLocaleString()}`} delta={projection.netDelta} deltaLabel={`${projection.netDelta >= 0 ? "+" : "-"}${sym}${Math.abs(projection.netDelta).toLocaleString()}/mo`} />
                  <ImpactMetric label="Net Worth Impact" icon={PiggyBank} current={`${sym}${totalNetWorth.toLocaleString()}`} projected={`${sym}${projection.newNW.toLocaleString()}`} delta={-active.oneTimeCost} deltaLabel={active.oneTimeCost > 0 ? `-${sym}${active.oneTimeCost.toLocaleString()} upfront` : "No upfront cost"} />
                </div>

                {/* Upfront cost callout */}
                {active.oneTimeCost > 0 && (
                  <div className="rounded-lg border-l-2 border-l-caution bg-caution/15 p-4">
                    <p className="text-sm font-medium flex items-center gap-2"><Lightbulb className="h-4 w-4 text-caution" /> Upfront payment required</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      This scenario requires <span className="font-mono font-medium">{sym}{active.oneTimeCost.toLocaleString()}</span> immediately, reducing your net worth before monthly changes kick in.
                    </p>
                  </div>
                )}

                {/* 12-month timeline */}
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between pb-3">
                    <CardTitle className="text-base flex items-center gap-2"><Calendar className="h-4 w-4 text-chart-2" /> 12-Month Projection</CardTitle>
                    <Button variant="ghost" size="sm" className="text-xs gap-1" onClick={() => setShowTimeline(!showTimeline)}>
                      {showTimeline ? <><ChevronUp className="h-3 w-3" /> Hide</> : <><ChevronDown className="h-3 w-3" /> Show</>}
                    </Button>
                  </CardHeader>
                  <AnimatePresence>
                    {showTimeline && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                        <CardContent className="pt-0">
                          <div className="overflow-x-auto">
                          <div className="min-w-[360px]">
                          <div className="flex items-center text-[10px] text-muted-foreground uppercase tracking-wider font-medium py-2 border-b">
                            <span className="w-24">Month</span>
                            <span className="flex-1 text-right">Net Worth</span>
                            <span className="w-28 text-right">Savings</span>
                          </div>
                          {projection.timeline.map((row) => (
                            <div key={row.month} className={`flex items-center text-xs py-2 border-b border-border/50 last:border-0 ${row.netWorth < 0 ? "text-risk/80" : ""}`}>
                              <span className="w-24 text-muted-foreground">{row.month}</span>
                              <span className="flex-1 font-mono text-right">{sym}{row.netWorth.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                              <span className={`w-28 font-mono text-right ${row.savings >= 0 ? "text-safe" : "text-risk"}`}>
                                {row.savings >= 0 ? "+" : ""}{sym}{row.savings.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                              </span>
                            </div>
                          ))}
                          <div className="flex items-center text-xs font-semibold py-3 border-t-2">
                            <span className="w-24">12-mo total</span>
                            <span className="flex-1 text-right font-mono">{sym}{projection.timeline[11]?.netWorth.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                            <span className={`w-28 text-right font-mono ${projection.newNet * 12 >= 0 ? "text-safe" : "text-risk"}`}>
                              {projection.newNet * 12 >= 0 ? "+" : ""}{sym}{(projection.newNet * 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                            </span>
                          </div>
                          </div>
                          </div>
                        </CardContent>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>
            ) : (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Card className="h-full min-h-[400px] flex items-center justify-center">
                  <CardContent className="text-center space-y-4 py-16">
                    <div className="h-20 w-20 rounded-2xl bg-chart-2/15 flex items-center justify-center mx-auto">
                      <Zap className="h-10 w-10 text-chart-2" />
                    </div>
                    <div>
                      <p className="text-base font-semibold">Model your next big decision</p>
                      <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                        Pick a preset from the left or create a custom scenario. Edit the values to see real-time impact on your runway, score, and cash flow.
                      </p>
                    </div>
                    <div className="flex items-center gap-4 justify-center text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><RotateCcw className="h-3 w-3" /> Tweak anytime</span>
                      <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> 12-mo forecast</span>
                      <span className="flex items-center gap-1"><ShieldAlert className="h-3 w-3" /> Risk analysis</span>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </StaggerContainer>
  );
}
