"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/animated-number";
import { StaggerContainer, StaggerItem } from "@/components/stagger";
import { AddInvestmentDialog } from "@/components/add-investment-dialog";
import { ConfirmDeleteDialog, useConfirmDelete } from "@/components/confirm-delete-dialog";
import { useData } from "@/lib/store";
import {
  TrendingUp,
  TrendingDown,
  Trash2,
  Pencil,
  BarChart3,
  Gem,
  Landmark,
  Coins,
  Bitcoin,
  Home,
  CircleDollarSign,
  HelpCircle,
  PieChart,
  CalendarDays,
} from "lucide-react";
import {
  PieChart as RechartsPie,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { InvestmentHolding, InvestmentAssetClass } from "@/lib/types";
import { ASSET_CLASSES } from "@/lib/types";

const classIcons: Record<string, typeof BarChart3> = {
  Stocks: BarChart3,
  "Mutual Funds": PieChart,
  Gold: Coins,
  Silver: Gem,
  "Fixed Deposit": Landmark,
  Bonds: Landmark,
  Crypto: Bitcoin,
  "Real Estate": Home,
  Other: HelpCircle,
};

const classColors: Record<string, { border: string; bg: string; text: string; shadow: string; rowBg: string }> = {
  Stocks: { border: "border-l-chart-2", bg: "bg-chart-2/25", text: "text-chart-2", shadow: "hover:shadow-chart-2/10", rowBg: "bg-chart-2/10" },
  "Mutual Funds": { border: "border-l-safe", bg: "bg-safe/25", text: "text-safe", shadow: "hover:shadow-safe/10", rowBg: "bg-safe/10" },
  Gold: { border: "border-l-caution", bg: "bg-caution/25", text: "text-caution", shadow: "hover:shadow-caution/10", rowBg: "bg-caution/10" },
  Silver: { border: "border-l-muted-foreground", bg: "bg-muted/60", text: "text-muted-foreground", shadow: "hover:shadow-muted-foreground/10", rowBg: "bg-muted/25" },
  "Fixed Deposit": { border: "border-l-chart-4", bg: "bg-chart-4/25", text: "text-chart-4", shadow: "hover:shadow-chart-4/10", rowBg: "bg-chart-4/10" },
  Bonds: { border: "border-l-chart-4", bg: "bg-chart-4/25", text: "text-chart-4", shadow: "hover:shadow-chart-4/10", rowBg: "bg-chart-4/10" },
  Crypto: { border: "border-l-[oklch(0.58_0.28_295)]", bg: "bg-[oklch(0.58_0.28_295_/_0.25)]", text: "text-[oklch(0.58_0.28_295)]", shadow: "hover:shadow-[oklch(0.58_0.28_295_/_0.1)]", rowBg: "bg-[oklch(0.58_0.28_295_/_0.10)]" },
  "Real Estate": { border: "border-l-[oklch(0.65_0.16_185)]", bg: "bg-[oklch(0.65_0.16_185_/_0.25)]", text: "text-[oklch(0.65_0.16_185)]", shadow: "hover:shadow-[oklch(0.65_0.16_185_/_0.1)]", rowBg: "bg-[oklch(0.65_0.16_185_/_0.10)]" },
  Other: { border: "border-l-muted-foreground", bg: "bg-muted/60", text: "text-muted-foreground", shadow: "hover:shadow-muted-foreground/10", rowBg: "bg-muted/25" },
};

export default function InvestmentsPage() {
  const { investments, portfolioSummary, deleteInvestment, updateInvestment, currency } = useData();
  const sym = currency.symbol;
  const { totalInvested, totalCurrentValue, totalGainLoss, totalGainLossPct, allocationByClass } = portfolioSummary;
  const [editHolding, setEditHolding] = useState<InvestmentHolding | null>(null);
  const { state: delState, confirmDelete, close: closeDelete } = useConfirmDelete();

  const isGain = totalGainLoss >= 0;

  return (
    <StaggerContainer className="space-y-8">
      <StaggerItem>
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Investments & Assets</h1>
            <p className="text-muted-foreground mt-1">
              Track your portfolio and assets — stocks, mutual funds, gold, real estate, and more.
            </p>
          </div>
          <AddInvestmentDialog />
        </div>
      </StaggerItem>

      {/* Portfolio Summary Banner */}
      <StaggerItem>
        <Card className={`bg-gradient-to-r ${isGain ? "from-safe/10 via-safe/5" : "from-risk/10 via-risk/5"} to-transparent ${isGain ? "border-safe/20" : "border-risk/20"} transition-all duration-300 hover:shadow-lg`}>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Portfolio Value</p>
                <p className="text-3xl sm:text-4xl font-bold font-mono mt-1">
                  {sym}<AnimatedNumber value={totalCurrentValue} />
                </p>
              </div>
              <div className="flex items-center gap-4 sm:gap-6">
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Invested</p>
                  <p className="text-lg font-bold font-mono">
                    {sym}<AnimatedNumber value={totalInvested} />
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Returns</p>
                  <p className={`text-lg font-bold font-mono flex items-center gap-1 ${isGain ? "text-safe" : "text-risk"}`}>
                    {isGain ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                    {isGain ? "+" : ""}{sym}{Math.abs(totalGainLoss).toLocaleString()}
                    <span className="text-sm font-normal">
                      ({isGain ? "+" : ""}{totalGainLossPct.toFixed(1)}%)
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </StaggerItem>

      {/* Allocation Chart + Stats */}
      {investments.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-5">
          <StaggerItem className="lg:col-span-2">
            <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
              <CardHeader>
                <CardTitle>Allocation</CardTitle>
                <p className="text-xs text-muted-foreground">By asset class</p>
              </CardHeader>
              <CardContent className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPie>
                    <Pie
                      data={allocationByClass}
                      cx="50%"
                      cy="50%"
                      innerRadius="50%"
                      outerRadius="85%"
                      paddingAngle={3}
                      dataKey="value"
                      animationDuration={1200}
                      animationEasing="ease-out"
                      stroke="none"
                    >
                      {allocationByClass.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: "oklch(0.205 0.025 265)",
                        border: "1px solid oklch(1 0 0 / 10%)",
                        borderRadius: "10px",
                        boxShadow: "0 8px 32px oklch(0 0 0 / 40%)",
                        padding: "10px 14px",
                      }}
                      labelStyle={{ color: "oklch(0.985 0 0)", fontWeight: 600 }}
                      formatter={(value) => [`${sym}${Number(value).toLocaleString()}`, "Value"]}
                    />
                  </RechartsPie>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </StaggerItem>

          <StaggerItem className="lg:col-span-3">
            <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
              <CardHeader>
                <CardTitle>Asset Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {allocationByClass.map((cls) => {
                  const Icon = classIcons[cls.name] ?? HelpCircle;
                  return (
                    <div key={cls.name} className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ background: `${cls.color}22` }}>
                        <Icon className="h-4 w-4" style={{ color: cls.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium">{cls.name}</p>
                          <p className="text-sm font-bold font-mono">
                            {sym}{cls.value.toLocaleString()}
                          </p>
                        </div>
                        <div className="w-full bg-muted/50 rounded-full h-1.5 mt-1">
                          <div
                            className="h-1.5 rounded-full transition-all duration-700"
                            style={{ width: `${cls.pct}%`, background: cls.color }}
                          />
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground w-10 text-right">{cls.pct}%</span>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </StaggerItem>
        </div>
      )}

      {/* Holdings Table */}
      <StaggerItem>
        <Card className="transition-all duration-300 hover:shadow-lg hover:shadow-foreground/5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Holdings</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">{investments.length} investment{investments.length !== 1 ? "s" : ""}</p>
            </div>
          </CardHeader>
          <CardContent>
            {investments.length > 0 ? (
              <div className="space-y-3">
                {investments.map((h) => {
                  const invested = h.buyPrice * h.units;
                  const current = h.currentPrice * h.units;
                  const gl = current - invested;
                  const glPct = invested > 0 ? (gl / invested) * 100 : 0;
                  const gain = gl >= 0;
                  const colors = classColors[h.assetClass] ?? classColors.Other;
                  const Icon = classIcons[h.assetClass] ?? HelpCircle;
                  const hasMaturity = h.maturityDate != null;
                  const maturityDate = hasMaturity ? new Date(h.maturityDate!).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null;

                  return (
                    <div
                      key={h.id}
                      className={`flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 rounded-xl border-l-3 p-4 transition-all duration-200 hover:shadow-md ${colors.border} ${colors.shadow} ${colors.rowBg}`}
                    >
                      <div className={`h-10 w-10 rounded-lg ${colors.bg} flex items-center justify-center shrink-0`}>
                        <Icon className={`h-5 w-5 ${colors.text}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold truncate">{h.name}</p>
                          <Badge variant="outline" className="text-[10px]">{h.assetClass}</Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
                          <span>{h.units} units @ {sym}{h.buyPrice.toLocaleString()}</span>
                          {h.monthlyContribution && h.monthlyContribution > 0 && (
                            <Badge variant="outline" className="text-[10px] border-safe/30 text-safe">
                              SIP {sym}{h.monthlyContribution.toLocaleString()}/mo
                            </Badge>
                          )}
                          {maturityDate && (
                            <span className="flex items-center gap-1">
                              <CalendarDays className="h-3 w-3" />
                              Matures {maturityDate}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold font-mono">
                          {sym}{current.toLocaleString()}
                        </p>
                        <p className={`text-xs font-medium ${gain ? "text-safe" : "text-risk"}`}>
                          {gain ? "+" : ""}{sym}{Math.abs(gl).toLocaleString()} ({gain ? "+" : ""}{glPct.toFixed(1)}%)
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 sm:h-7 sm:w-7 text-muted-foreground hover:text-foreground"
                          onClick={() => setEditHolding(h)}
                          aria-label="Edit investment"
                        >
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 sm:h-7 sm:w-7 text-muted-foreground hover:text-risk"
                          onClick={() => confirmDelete("Delete Investment", `Delete "${h.name}"? This cannot be undone.`, () => deleteInvestment(h.id))}
                          aria-label="Delete investment"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 space-y-2">
                <CircleDollarSign className="h-10 w-10 mx-auto opacity-30" />
                <p className="text-sm font-medium text-muted-foreground">No investments yet</p>
                <p className="text-xs text-muted-foreground">Add your first holding to start tracking your portfolio.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </StaggerItem>

      {/* Edit Dialog */}
      {editHolding && (
        <EditHoldingDialog
          holding={editHolding}
          currencySymbol={sym}
          onSave={(updates) => {
            updateInvestment(editHolding.id, updates);
            setEditHolding(null);
          }}
          onClose={() => setEditHolding(null)}
        />
      )}

      <ConfirmDeleteDialog state={delState} onClose={closeDelete} />
    </StaggerContainer>
  );
}

function EditHoldingDialog({
  holding,
  currencySymbol,
  onSave,
  onClose,
}: {
  holding: InvestmentHolding;
  currencySymbol: string;
  onSave: (updates: Partial<InvestmentHolding>) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(holding.name);
  const [assetClass, setAssetClass] = useState<InvestmentAssetClass>(holding.assetClass);
  const [units, setUnits] = useState(String(holding.units));
  const [buyPrice, setBuyPrice] = useState(String(holding.buyPrice));
  const [currentPrice, setCurrentPrice] = useState(String(holding.currentPrice));
  const [maturityDate, setMaturityDate] = useState(holding.maturityDate ? holding.maturityDate.split("T")[0] : "");
  const [monthlyContribution, setMonthlyContribution] = useState(holding.monthlyContribution ? String(holding.monthlyContribution) : "");

  const showMaturity = assetClass === "Fixed Deposit" || assetClass === "Bonds";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numUnits = parseFloat(units);
    const numBuy = parseFloat(buyPrice);
    const numCurrent = parseFloat(currentPrice);
    if (!name.trim() || isNaN(numUnits) || isNaN(numBuy) || isNaN(numCurrent)) return;

    onSave({
      name: name.trim(),
      assetClass,
      units: numUnits,
      buyPrice: numBuy,
      currentPrice: numCurrent,
      maturityDate: maturityDate ? new Date(maturityDate).toISOString() : undefined,
      monthlyContribution: monthlyContribution ? parseFloat(monthlyContribution) : undefined,
    });
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>Edit Investment</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div className="space-y-2">
            <label className="text-sm font-medium">Name <span className="text-risk">*</span></label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Asset Class <span className="text-risk">*</span></label>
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
              <label className="text-sm font-medium">Units <span className="text-risk">*</span></label>
              <Input type="number" step="any" value={units} onChange={(e) => setUnits(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Buy ({currencySymbol}) <span className="text-risk">*</span></label>
              <Input type="number" step="any" value={buyPrice} onChange={(e) => setBuyPrice(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Current ({currencySymbol}) <span className="text-risk">*</span></label>
              <Input type="number" step="any" value={currentPrice} onChange={(e) => setCurrentPrice(e.target.value)} required />
            </div>
          </div>
          {showMaturity && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Maturity Date</label>
              <Input type="date" value={maturityDate} onChange={(e) => setMaturityDate(e.target.value)} />
            </div>
          )}
          <div className="space-y-2">
            <label className="text-sm font-medium">Monthly SIP ({currencySymbol})</label>
            <Input type="number" step="any" min="0" placeholder="0" value={monthlyContribution} onChange={(e) => setMonthlyContribution(e.target.value)} />
          </div>
          <Button type="submit" className="w-full">Save Changes</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
