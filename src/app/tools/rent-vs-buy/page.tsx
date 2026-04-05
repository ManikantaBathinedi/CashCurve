"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { calculateRentVsBuy } from "@/lib/calculators";
import { Home, Banknote, TrendingUp, Percent, Clock, ArrowRight } from "lucide-react";

export default function RentVsBuyPage() {
  const [propertyPrice, setPropertyPrice] = useState(5000000);
  const [downPaymentPct, setDownPaymentPct] = useState(20);
  const [loanRate, setLoanRate] = useState(8.5);
  const [loanTenure, setLoanTenure] = useState(20);
  const [monthlyRent, setMonthlyRent] = useState(25000);
  const [rentIncrease, setRentIncrease] = useState(5);
  const [appreciation, setAppreciation] = useState(4);
  const [maintenance, setMaintenance] = useState(1);
  const [investReturn, setInvestReturn] = useState(12);

  const result = useMemo(
    () => calculateRentVsBuy(propertyPrice, downPaymentPct, loanRate, loanTenure, monthlyRent, rentIncrease, appreciation, maintenance, investReturn),
    [propertyPrice, downPaymentPct, loanRate, loanTenure, monthlyRent, rentIncrease, appreciation, maintenance, investReturn],
  );

  const maxCost = Math.max(...result.years.map((y) => Math.max(y.rentTotal, y.buyTotal)), 1);

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-10 rounded-xl bg-chart-2/15 flex items-center justify-center">
            <Home className="h-5 w-5 text-chart-2" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Rent vs Buy Calculator</h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Should you rent and invest the difference, or buy a home? Compare total costs over time.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Inputs */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Assumptions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <InputField label="Property Price" icon={<Home className="h-3 w-3" />} value={propertyPrice} onChange={setPropertyPrice} min={100000} max={100000000} step={100000} />
            <InputField label="Down Payment (%)" icon={<Percent className="h-3 w-3" />} value={downPaymentPct} onChange={setDownPaymentPct} min={0} max={100} step={1} />
            <InputField label="Loan Rate (% p.a.)" value={loanRate} onChange={setLoanRate} min={1} max={20} step={0.25} />
            <InputField label="Loan Tenure (Years)" icon={<Clock className="h-3 w-3" />} value={loanTenure} onChange={setLoanTenure} min={1} max={30} step={1} />
            <InputField label="Monthly Rent" icon={<Banknote className="h-3 w-3" />} value={monthlyRent} onChange={setMonthlyRent} min={1000} max={500000} step={1000} />
            <InputField label="Annual Rent Increase (%)" value={rentIncrease} onChange={setRentIncrease} min={0} max={20} step={0.5} />
            <InputField label="Property Appreciation (%)" value={appreciation} onChange={setAppreciation} min={0} max={20} step={0.5} />
            <InputField label="Maintenance Cost (%)" value={maintenance} onChange={setMaintenance} min={0} max={5} step={0.25} />
            <InputField label="Investment Return (%)" icon={<TrendingUp className="h-3 w-3" />} value={investReturn} onChange={setInvestReturn} min={1} max={30} step={0.5} />
          </CardContent>
        </Card>

        {/* Results */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Comparison</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Verdict */}
            <div className={`rounded-xl p-4 text-center ${result.verdict === "buy" ? "bg-safe/10 border border-safe/20" : "bg-chart-2/10 border border-chart-2/20"}`}>
              <Badge className={`mb-2 ${result.verdict === "buy" ? "bg-safe/20 text-safe border-safe/30" : "bg-chart-2/20 text-chart-2 border-chart-2/30"}`}>
                {result.verdict === "buy" ? "Buying wins" : "Renting wins"}
              </Badge>
              <p className="text-sm text-muted-foreground mt-1">
                After {loanTenure} years, <strong>{result.verdict === "buy" ? "buying" : "renting + investing"}</strong> leaves you {Math.abs(result.buyNetWealth - result.rentNetWealth).toLocaleString()} better off.
              </p>
            </div>

            {/* Key Numbers */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-chart-2/10 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Total Rent Paid</p>
                <p className="text-sm font-mono font-bold">{result.totalRentCost.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-safe/10 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Total Buy Cost</p>
                <p className="text-sm font-mono font-bold">{result.totalBuyCost.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-chart-2/10 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Renter&apos;s Corpus</p>
                <p className="text-sm font-mono font-bold">{result.rentInvestmentCorpus.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-safe/10 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Property Value</p>
                <p className="text-sm font-mono font-bold">{result.finalPropertyValue.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Monthly EMI</p>
                <p className="text-sm font-mono font-bold">{result.emi.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Down Payment</p>
                <p className="text-sm font-mono font-bold">{result.downPayment.toLocaleString()}</p>
              </div>
            </div>

            {/* Chart */}
            <div>
              <h3 className="text-xs font-medium text-muted-foreground mb-3">Cumulative Cost Over Time</h3>
              <div className="flex items-end gap-1" style={{ height: "128px" }}>
                {result.years.map((y) => {
                  const rentH = (y.rentTotal / maxCost) * 128;
                  const buyH = (y.buyTotal / maxCost) * 128;
                  return (
                    <div key={y.year} className="flex-1 flex items-end gap-px h-full" title={`Year ${y.year}: Rent ${y.rentTotal.toLocaleString()} | Buy ${y.buyTotal.toLocaleString()}`}>
                      <div className="w-1/2 bg-chart-2/50 rounded-t-sm" style={{ height: `${Math.max(rentH, 2)}px` }} />
                      <div className="w-1/2 bg-safe/50 rounded-t-sm" style={{ height: `${Math.max(buyH, 2)}px` }} />
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between mt-1 text-[9px] text-muted-foreground font-mono">
                <span>Year 1</span><span>Year {loanTenure}</span>
              </div>
              <div className="flex items-center justify-center gap-4 mt-2">
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-chart-2/50" /> Rent</span>
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-safe/50" /> Buy</span>
              </div>
            </div>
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
