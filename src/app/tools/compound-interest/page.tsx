"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { calculateCompoundInterest } from "@/lib/calculators";
import { Percent, IndianRupee, Clock, TrendingUp } from "lucide-react";

const COMPOUNDING_OPTIONS = [
  { label: "Monthly", value: 12 },
  { label: "Quarterly", value: 4 },
  { label: "Half-Yearly", value: 2 },
  { label: "Yearly", value: 1 },
] as const;

export default function CompoundInterestPage() {
  const [principal, setPrincipal] = useState(500000);
  const [rate, setRate] = useState(8);
  const [tenureYears, setTenureYears] = useState(10);
  const [compounding, setCompounding] = useState(12);

  const result = useMemo(
    () => calculateCompoundInterest(principal, rate, tenureYears, compounding),
    [principal, rate, tenureYears, compounding],
  );

  const principalPercent = result.futureValue > 0 ? (principal / result.futureValue) * 100 : 100;
  const interestPercent = 100 - principalPercent;

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const principalArc = (principalPercent / 100) * circumference;
  const interestArc = (interestPercent / 100) * circumference;

  // Year-by-year growth
  const yearlyGrowth = useMemo(() => {
    const years: { year: number; value: number }[] = [];
    for (let y = 1; y <= tenureYears; y++) {
      const r = calculateCompoundInterest(principal, rate, y, compounding);
      years.push({ year: y, value: r.futureValue });
    }
    return years;
  }, [principal, rate, tenureYears, compounding]);

  const maxValue = Math.max(...yearlyGrowth.map((y) => y.value), 1);

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-10 rounded-xl bg-primary/15 flex items-center justify-center">
            <Percent className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Compound Interest Calculator</h1>
        </div>
        <p className="text-muted-foreground text-sm">
          See how a lump-sum investment grows with the power of compounding.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Inputs */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Investment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <IndianRupee className="h-3 w-3" /> Principal Amount
              </label>
              <Input
                type="number"
                value={principal}
                onChange={(e) => setPrincipal(Math.max(0, Number(e.target.value) || 0))}
                className="h-9 font-mono"
              />
              <input
                type="range"
                min={1000}
                max={50000000}
                step={1000}
                value={principal}
                onChange={(e) => setPrincipal(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>1K</span><span>5Cr</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Interest Rate (% p.a.)</label>
              <Input
                type="number"
                step={0.1}
                value={rate}
                onChange={(e) => setRate(Math.max(0, Number(e.target.value) || 0))}
                className="h-9 font-mono"
              />
              <input
                type="range"
                min={1}
                max={30}
                step={0.1}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>1%</span><span>30%</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Clock className="h-3 w-3" /> Time Period (Years)
              </label>
              <Input
                type="number"
                value={tenureYears}
                onChange={(e) => setTenureYears(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                className="h-9 font-mono"
              />
              <input
                type="range"
                min={1}
                max={50}
                step={1}
                value={tenureYears}
                onChange={(e) => setTenureYears(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>1 yr</span><span>50 yrs</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Compounding Frequency</label>
              <div className="flex rounded-lg border border-border/50 bg-muted/30 p-0.5 gap-0.5" role="group">
                {COMPOUNDING_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setCompounding(opt.value)}
                    aria-pressed={compounding === opt.value}
                    className={`flex-1 px-2 py-1.5 text-[11px] font-medium rounded-md transition-all ${
                      compounding === opt.value
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Growth Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center gap-8">
              {/* Donut */}
              <div className="relative shrink-0">
                <svg width="150" height="150" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r={radius} fill="none" strokeWidth="12" className="stroke-muted/20" />
                  <circle
                    cx="60" cy="60" r={radius}
                    fill="none" strokeWidth="12"
                    className="stroke-primary"
                    strokeDasharray={`${principalArc} ${circumference}`}
                    strokeLinecap="round"
                    transform="rotate(-90 60 60)"
                  />
                  <circle
                    cx="60" cy="60" r={radius}
                    fill="none" strokeWidth="12"
                    className="stroke-safe"
                    strokeDasharray={`${interestArc} ${circumference}`}
                    strokeDashoffset={-principalArc}
                    strokeLinecap="round"
                    transform="rotate(-90 60 60)"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] text-muted-foreground">Final Value</span>
                  <span className="text-base font-bold font-mono">
                    {result.futureValue >= 10000000
                      ? `${(result.futureValue / 10000000).toFixed(1)}Cr`
                      : result.futureValue >= 100000
                        ? `${(result.futureValue / 100000).toFixed(1)}L`
                        : result.futureValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>
              </div>

              {/* Stats */}
              <div className="flex-1 space-y-3 w-full">
                <div className="flex items-center justify-between p-3 rounded-lg bg-primary/10 border border-primary/20">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-primary" />
                    <span className="text-sm font-medium">Principal</span>
                  </div>
                  <span className="text-sm font-bold font-mono">{principal.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-safe/10 border border-safe/20">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-safe" />
                    <span className="text-sm font-medium">Interest Earned</span>
                  </div>
                  <span className="text-sm font-bold font-mono">{result.totalInterest.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">Maturity Value</span>
                  </div>
                  <span className="text-sm font-bold font-mono">{result.futureValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
              </div>
            </div>

            {/* Growth curve */}
            <div>
              <h3 className="text-xs font-medium text-muted-foreground mb-3">Growth Over Time</h3>
              <div className="flex items-end gap-1 h-32">
                {yearlyGrowth.map((y) => {
                  const principalH = (principal / maxValue) * 100;
                  const interestH = ((y.value - principal) / maxValue) * 100;
                  return (
                    <div key={y.year} className="flex-1 flex flex-col items-center gap-0" title={`Year ${y.year}: ${y.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}>
                      <div className="w-full flex flex-col justify-end" style={{ height: "100%" }}>
                        <div className="w-full bg-safe/50 rounded-t-sm" style={{ height: `${interestH}%`, minHeight: interestH > 0 ? "1px" : 0 }} />
                        <div className="w-full bg-primary/50 rounded-b-sm" style={{ height: `${principalH}%`, minHeight: "1px" }} />
                      </div>
                      {(y.year === 1 || y.year === tenureYears || y.year % 5 === 0) && (
                        <span className="text-[8px] text-muted-foreground mt-1">{y.year}</span>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-4 mt-2 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-primary/50" /> Principal</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-safe/50" /> Interest</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
