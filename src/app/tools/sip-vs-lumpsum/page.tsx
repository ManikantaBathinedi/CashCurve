"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { calculateSIPvsLumpsum } from "@/lib/calculators";
import { BarChart3, TrendingUp, Banknote, Percent, Clock } from "lucide-react";

export default function SIPvsLumpsumPage() {
  const [totalAmount, setTotalAmount] = useState(1200000);
  const [annualReturn, setAnnualReturn] = useState(12);
  const [tenureYears, setTenureYears] = useState(10);

  const result = useMemo(
    () => calculateSIPvsLumpsum(totalAmount, annualReturn, tenureYears),
    [totalAmount, annualReturn, tenureYears],
  );

  const maxVal = Math.max(...result.yearlyComparison.map((y) => Math.max(y.sipValue, y.lumpsumValue)), 1);

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-10 rounded-xl bg-primary/15 flex items-center justify-center">
            <BarChart3 className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">SIP vs Lump Sum</h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Have a lump sum? Compare investing it all at once versus spreading it as monthly SIP.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Inputs */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Investment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <InputField label="Total Amount" icon={<Banknote className="h-3 w-3" />} value={totalAmount} onChange={setTotalAmount} min={1000} max={100000000} step={10000} />
            <InputField label="Expected Return (% p.a.)" icon={<Percent className="h-3 w-3" />} value={annualReturn} onChange={setAnnualReturn} min={1} max={30} step={0.5} />
            <InputField label="Investment Period (Years)" icon={<Clock className="h-3 w-3" />} value={tenureYears} onChange={setTenureYears} min={1} max={40} step={1} />

            {result.monthlyAmount && (
              <div className="rounded-lg bg-muted/50 p-3 mt-2">
                <p className="text-[10px] text-muted-foreground font-medium">SIP Monthly Amount</p>
                <p className="text-base font-mono font-bold">{result.monthlyAmount.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground">{totalAmount.toLocaleString()} spread over {tenureYears * 12} months</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Results */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Comparison</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Verdict */}
            <div className={`rounded-xl p-4 text-center ${result.verdict === "lumpsum" ? "bg-safe/10 border border-safe/20" : result.verdict === "sip" ? "bg-chart-4/10 border border-chart-4/20" : "bg-muted/30 border"}`}>
              <Badge className={`mb-2 ${result.verdict === "lumpsum" ? "bg-safe/20 text-safe border-safe/30" : result.verdict === "sip" ? "bg-chart-4/20 text-chart-4 border-chart-4/30" : ""}`}>
                {result.verdict === "lumpsum" ? "Lump Sum Wins" : result.verdict === "sip" ? "SIP Wins" : "Both Equal"}
              </Badge>
              <p className="text-sm text-muted-foreground mt-1">
                {result.verdict === "lumpsum"
                  ? `Lump sum earns ${(result.lumpsumReturns - result.sipReturns).toLocaleString()} more over ${tenureYears} years.`
                  : result.verdict === "sip"
                    ? `SIP earns ${(result.sipReturns - result.lumpsumReturns).toLocaleString()} more over ${tenureYears} years.`
                    : "Both strategies yield equal returns."}
              </p>
            </div>

            {/* Side-by-side results */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-safe/10 border border-safe/20 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Lump Sum Value</p>
                <p className="text-sm font-mono font-bold text-safe">{result.lumpsumValue.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground mt-1">Returns: {result.lumpsumReturns.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-chart-4/10 border border-chart-4/20 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">SIP Value</p>
                <p className="text-sm font-mono font-bold text-chart-4">{result.sipValue.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground mt-1">Returns: {result.sipReturns.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Total Invested</p>
                <p className="text-sm font-mono font-bold">{totalAmount.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-[10px] text-muted-foreground font-medium mb-1">Difference</p>
                <p className="text-sm font-mono font-bold">{Math.abs(result.lumpsumValue - result.sipValue).toLocaleString()}</p>
              </div>
            </div>

            {/* Year-by-year chart */}
            {result.yearlyComparison.length > 0 && (
              <div>
                <h3 className="text-xs font-medium text-muted-foreground mb-3">Growth Over Time</h3>
                <div className="flex items-end gap-1" style={{ height: "128px" }}>
                  {result.yearlyComparison.map((y) => {
                    const lsH = (y.lumpsumValue / maxVal) * 128;
                    const sipH = (y.sipValue / maxVal) * 128;
                    return (
                      <div key={y.year} className="flex-1 flex items-end gap-px h-full" title={`Year ${y.year}: Lumpsum ${y.lumpsumValue.toLocaleString()} | SIP ${y.sipValue.toLocaleString()}`}>
                        <div className="w-1/2 bg-safe/50 rounded-t-sm" style={{ height: `${Math.max(lsH, 2)}px` }} />
                        <div className="w-1/2 bg-chart-4/50 rounded-t-sm" style={{ height: `${Math.max(sipH, 2)}px` }} />
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between mt-1 text-[9px] text-muted-foreground font-mono">
                  <span>Year 1</span><span>Year {tenureYears}</span>
                </div>
                <div className="flex items-center justify-center gap-4 mt-2">
                  <span className="flex items-center gap-1 text-[10px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-safe/50" /> Lump Sum</span>
                  <span className="flex items-center gap-1 text-[10px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-chart-4/50" /> SIP</span>
                </div>
              </div>
            )}

            <p className="text-[10px] text-muted-foreground leading-relaxed">
              <strong>Key insight:</strong> Mathematically, lump sum wins when markets grow steadily — your entire capital compounds from day one.
              SIP wins in volatile markets through rupee-cost averaging. Consider your risk tolerance and market conditions.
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
