"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { calculateEMI } from "@/lib/calculators";
import { Calculator, IndianRupee, Clock, PieChart } from "lucide-react";

export default function EMICalculatorPage() {
  const [principal, setPrincipal] = useState(1000000);
  const [rate, setRate] = useState(8.5);
  const [tenureYears, setTenureYears] = useState(5);

  const result = useMemo(
    () => calculateEMI(principal, rate, tenureYears * 12),
    [principal, rate, tenureYears],
  );

  const interestPercent = result.totalPayment > 0 ? (result.totalInterest / result.totalPayment) * 100 : 0;
  const principalPercent = 100 - interestPercent;

  // SVG donut
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const principalArc = (principalPercent / 100) * circumference;
  const interestArc = (interestPercent / 100) * circumference;

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-10 rounded-xl bg-chart-2/15 flex items-center justify-center">
            <Calculator className="h-5 w-5 text-chart-2" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">EMI Calculator</h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Calculate your Equated Monthly Instalment for any loan amount, interest rate, and tenure.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Inputs */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Loan Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <IndianRupee className="h-3 w-3" /> Loan Amount
              </label>
              <Input
                type="number"
                value={principal}
                onChange={(e) => setPrincipal(Math.max(0, Number(e.target.value) || 0))}
                className="h-9 font-mono"
              />
              <input
                type="range"
                min={10000}
                max={50000000}
                step={10000}
                value={principal}
                onChange={(e) => setPrincipal(Number(e.target.value))}
                className="w-full accent-chart-2"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>10K</span><span>5Cr</span>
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
                className="w-full accent-chart-2"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>1%</span><span>30%</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Clock className="h-3 w-3" /> Loan Tenure (Years)
              </label>
              <Input
                type="number"
                value={tenureYears}
                onChange={(e) => setTenureYears(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                className="h-9 font-mono"
              />
              <input
                type="range"
                min={1}
                max={30}
                step={1}
                value={tenureYears}
                onChange={(e) => setTenureYears(Number(e.target.value))}
                className="w-full accent-chart-2"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>1 yr</span><span>30 yrs</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">EMI Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row items-center gap-8">
              {/* Donut chart */}
              <div className="relative shrink-0">
                <svg width="150" height="150" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r={radius} fill="none" strokeWidth="12" className="stroke-muted/20" />
                  <circle
                    cx="60" cy="60" r={radius}
                    fill="none" strokeWidth="12"
                    className="stroke-chart-2"
                    strokeDasharray={`${principalArc} ${circumference}`}
                    strokeLinecap="round"
                    transform="rotate(-90 60 60)"
                  />
                  <circle
                    cx="60" cy="60" r={radius}
                    fill="none" strokeWidth="12"
                    className="stroke-risk"
                    strokeDasharray={`${interestArc} ${circumference}`}
                    strokeDashoffset={-principalArc}
                    strokeLinecap="round"
                    transform="rotate(-90 60 60)"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] text-muted-foreground">Monthly</span>
                  <span className="text-lg font-bold font-mono">{result.emi.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
              </div>

              {/* Stats */}
              <div className="flex-1 space-y-4 w-full">
                <div className="flex items-center justify-between p-3 rounded-lg bg-chart-2/10 border border-chart-2/20">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-chart-2" />
                    <span className="text-sm font-medium">Principal</span>
                  </div>
                  <span className="text-sm font-bold font-mono">{principal.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-risk/10 border border-risk/20">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-risk" />
                    <span className="text-sm font-medium">Total Interest</span>
                  </div>
                  <span className="text-sm font-bold font-mono">{result.totalInterest.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border">
                  <div className="flex items-center gap-2">
                    <PieChart className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-sm font-medium">Total Payment</span>
                  </div>
                  <span className="text-sm font-bold font-mono">{result.totalPayment.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
