"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { calculatePrepayVsInvest } from "@/lib/calculators";
import { Banknote, TrendingUp, Percent, Clock, ArrowDownRight } from "lucide-react";

export default function PrepayVsInvestPage() {
  const [outstanding, setOutstanding] = useState(3000000);
  const [loanRate, setLoanRate] = useState(8.5);
  const [remainingYears, setRemainingYears] = useState(15);
  const [extraAmount, setExtraAmount] = useState(500000);
  const [investReturn, setInvestReturn] = useState(12);

  const result = useMemo(
    () => calculatePrepayVsInvest(outstanding, loanRate, remainingYears * 12, extraAmount, investReturn),
    [outstanding, loanRate, remainingYears, extraAmount, investReturn],
  );

  const maxBar = Math.max(result.interestSaved, result.investmentGain, 1);

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-10 rounded-xl bg-caution/15 flex items-center justify-center">
            <ArrowDownRight className="h-5 w-5 text-caution" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Prepay Loan vs Invest</h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Got extra cash? See whether prepaying your loan or investing it earns you more.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Inputs */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Your Scenario</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <InputField label="Loan Outstanding" icon={<Banknote className="h-3 w-3" />} value={outstanding} onChange={setOutstanding} min={10000} max={100000000} step={50000} />
            <InputField label="Loan Rate (% p.a.)" icon={<Percent className="h-3 w-3" />} value={loanRate} onChange={setLoanRate} min={1} max={20} step={0.25} />
            <InputField label="Remaining Tenure (Years)" icon={<Clock className="h-3 w-3" />} value={remainingYears} onChange={setRemainingYears} min={1} max={30} step={1} />
            <InputField label="Extra Amount" icon={<Banknote className="h-3 w-3" />} value={extraAmount} onChange={setExtraAmount} min={1000} max={50000000} step={10000} />
            <InputField label="Invest Return (% p.a.)" icon={<TrendingUp className="h-3 w-3" />} value={investReturn} onChange={setInvestReturn} min={1} max={30} step={0.5} />
          </CardContent>
        </Card>

        {/* Results */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Comparison</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Verdict */}
            <div className={`rounded-xl p-4 text-center ${result.verdict === "prepay" ? "bg-safe/10 border border-safe/20" : result.verdict === "invest" ? "bg-chart-4/10 border border-chart-4/20" : "bg-muted/30 border"}`}>
              <Badge className={`mb-2 ${result.verdict === "prepay" ? "bg-safe/20 text-safe border-safe/30" : result.verdict === "invest" ? "bg-chart-4/20 text-chart-4 border-chart-4/30" : ""}`}>
                {result.verdict === "prepay" ? "Prepay Wins" : result.verdict === "invest" ? "Investing Wins" : "Neutral"}
              </Badge>
              <p className="text-sm text-muted-foreground mt-1">
                {result.verdict === "prepay"
                  ? `Prepaying saves you ${(result.interestSaved - result.investmentGain).toLocaleString()} more than investing.`
                  : result.verdict === "invest"
                    ? `Investing earns you ${(result.investmentGain - result.interestSaved).toLocaleString()} more than prepaying.`
                    : "Both options are roughly equal."}
              </p>
            </div>

            {/* Visual comparison */}
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-safe" />
                    <span className="text-sm font-medium">Prepay Loan</span>
                  </div>
                  <span className="text-sm font-mono font-bold">{result.interestSaved.toLocaleString()} saved</span>
                </div>
                <div className="h-6 bg-muted/30 rounded-full overflow-hidden">
                  <div className="h-full bg-safe/60 rounded-full transition-all flex items-center px-2" style={{ width: `${Math.max((result.interestSaved / maxBar) * 100, 2)}%` }}>
                    {result.interestSaved > maxBar * 0.15 && <span className="text-[10px] font-mono text-safe-foreground">{result.interestSaved.toLocaleString()}</span>}
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  Save {result.monthsSaved} months of EMIs ({result.emi.toLocaleString()}/mo)
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-chart-4" />
                    <span className="text-sm font-medium">Invest Instead</span>
                  </div>
                  <span className="text-sm font-mono font-bold">{result.investmentGain.toLocaleString()} gained</span>
                </div>
                <div className="h-6 bg-muted/30 rounded-full overflow-hidden">
                  <div className="h-full bg-chart-4/60 rounded-full transition-all flex items-center px-2" style={{ width: `${Math.max((result.investmentGain / maxBar) * 100, 2)}%` }}>
                    {result.investmentGain > maxBar * 0.15 && <span className="text-[10px] font-mono">{result.investmentGain.toLocaleString()}</span>}
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">
                  {extraAmount.toLocaleString()} grows to {result.investmentValue.toLocaleString()} in {remainingYears} years at {investReturn}%
                </p>
              </div>
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-safe/10 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Interest Saved</p>
                <p className="text-sm font-mono font-bold text-safe">{result.interestSaved.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-chart-4/10 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Investment Gain</p>
                <p className="text-sm font-mono font-bold text-chart-4">{result.investmentGain.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Months Saved</p>
                <p className="text-sm font-mono font-bold">{result.monthsSaved}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Current EMI</p>
                <p className="text-sm font-mono font-bold">{result.emi.toLocaleString()}</p>
              </div>
            </div>

            <p className="text-[10px] text-muted-foreground leading-relaxed">
              <strong>Note:</strong> Prepaying reduces interest burden and gives guaranteed returns equal to your loan rate.
              Investing offers potentially higher but uncertain returns. Consider your risk tolerance.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function InputField({ label, icon, value, onChange, min, max, step }: { label: string; icon?: React.ReactNode; value: number; onChange: (v: number) => void; min: number; max: number; step: number }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
        {icon} {label}
      </label>
      <Input type="number" step={step} value={value} onChange={(e) => onChange(Math.max(min, Number(e.target.value) || min))} className="h-8 font-mono text-sm" />
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary h-1" />
    </div>
  );
}
