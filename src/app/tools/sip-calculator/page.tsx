"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { calculateSIP } from "@/lib/calculators";
import { TrendingUp, IndianRupee, Clock, BarChart3 } from "lucide-react";

export default function SIPCalculatorPage() {
  const [monthly, setMonthly] = useState(10000);
  const [rate, setRate] = useState(12);
  const [tenureYears, setTenureYears] = useState(10);

  const result = useMemo(
    () => calculateSIP(monthly, rate, tenureYears * 12),
    [monthly, rate, tenureYears],
  );

  const investedPercent = result.futureValue > 0 ? (result.totalInvested / result.futureValue) * 100 : 100;
  const returnsPercent = 100 - investedPercent;

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const investedArc = (investedPercent / 100) * circumference;
  const returnsArc = (returnsPercent / 100) * circumference;

  // Year-by-year growth for the bar chart
  const yearlyGrowth = useMemo(() => {
    const years: { year: number; invested: number; value: number }[] = [];
    for (let y = 1; y <= tenureYears; y++) {
      const r = calculateSIP(monthly, rate, y * 12);
      years.push({ year: y, invested: r.totalInvested, value: r.futureValue });
    }
    return years;
  }, [monthly, rate, tenureYears]);

  const maxValue = Math.max(...yearlyGrowth.map((y) => y.value), 1);

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-10 rounded-xl bg-safe/15 flex items-center justify-center">
            <TrendingUp className="h-5 w-5 text-safe" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">SIP Calculator</h1>
        </div>
        <p className="text-muted-foreground text-sm">
          See how systematic monthly investments compound into wealth over time.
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
                <IndianRupee className="h-3 w-3" /> Monthly Investment
              </label>
              <Input
                type="number"
                value={monthly}
                onChange={(e) => setMonthly(Math.max(0, Number(e.target.value) || 0))}
                className="h-9 font-mono"
              />
              <input
                type="range"
                min={500}
                max={500000}
                step={500}
                value={monthly}
                onChange={(e) => setMonthly(Number(e.target.value))}
                className="w-full accent-safe"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>500</span><span>5L</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Expected Return (% p.a.)</label>
              <Input
                type="number"
                step={0.5}
                value={rate}
                onChange={(e) => setRate(Math.max(0, Number(e.target.value) || 0))}
                className="h-9 font-mono"
              />
              <input
                type="range"
                min={1}
                max={30}
                step={0.5}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full accent-safe"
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
                onChange={(e) => setTenureYears(Math.max(1, Math.min(40, Number(e.target.value) || 1)))}
                className="h-9 font-mono"
              />
              <input
                type="range"
                min={1}
                max={40}
                step={1}
                value={tenureYears}
                onChange={(e) => setTenureYears(Number(e.target.value))}
                className="w-full accent-safe"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>1 yr</span><span>40 yrs</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Wealth Growth</CardTitle>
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
                    className="stroke-safe"
                    strokeDasharray={`${investedArc} ${circumference}`}
                    strokeLinecap="round"
                    transform="rotate(-90 60 60)"
                  />
                  <circle
                    cx="60" cy="60" r={radius}
                    fill="none" strokeWidth="12"
                    className="stroke-chart-4"
                    strokeDasharray={`${returnsArc} ${circumference}`}
                    strokeDashoffset={-investedArc}
                    strokeLinecap="round"
                    transform="rotate(-90 60 60)"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] text-muted-foreground">Future Value</span>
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
                <div className="flex items-center justify-between p-3 rounded-lg bg-safe/10 border border-safe/20">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-safe" />
                    <span className="text-sm font-medium">Total Invested</span>
                  </div>
                  <span className="text-sm font-bold font-mono">{result.totalInvested.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-chart-4/10 border border-chart-4/20">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-chart-4" />
                    <span className="text-sm font-medium">Returns</span>
                  </div>
                  <span className="text-sm font-bold font-mono">{result.totalReturns.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">Future Value</span>
                  </div>
                  <span className="text-sm font-bold font-mono">{result.futureValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
              </div>
            </div>

            {/* Year-by-year bar chart */}
            <div>
              <h3 className="text-xs font-medium text-muted-foreground mb-3">Year-by-Year Growth</h3>
              <div className="flex items-end gap-1 h-32">
                {yearlyGrowth.map((y) => {
                  const investedH = (y.invested / maxValue) * 100;
                  const returnsH = ((y.value - y.invested) / maxValue) * 100;
                  return (
                    <div key={y.year} className="flex-1 flex flex-col items-center gap-0" title={`Year ${y.year}: ${y.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}>
                      <div className="w-full flex flex-col justify-end" style={{ height: "100%" }}>
                        <div className="w-full bg-chart-4/50 rounded-t-sm" style={{ height: `${returnsH}%`, minHeight: returnsH > 0 ? "1px" : 0 }} />
                        <div className="w-full bg-safe/60 rounded-b-sm" style={{ height: `${investedH}%`, minHeight: "1px" }} />
                      </div>
                      {(y.year === 1 || y.year === tenureYears || y.year % 5 === 0) && (
                        <span className="text-[8px] text-muted-foreground mt-1">{y.year}</span>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-4 mt-2 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-safe/60" /> Invested</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-chart-4/50" /> Returns</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
