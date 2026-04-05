"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";
import { Info, ChevronDown, ChevronUp, Lightbulb } from "lucide-react";
import type { HealthScoreBreakdown } from "@/lib/store";

const GRADE_COLORS: Record<string, { ring: string; text: string; bg: string; label: string }> = {
  A: { ring: "stroke-safe", text: "text-safe", bg: "bg-safe/15", label: "Excellent" },
  B: { ring: "stroke-chart-2", text: "text-chart-2", bg: "bg-chart-2/15", label: "Good" },
  C: { ring: "stroke-caution", text: "text-caution", bg: "bg-caution/15", label: "Fair" },
  D: { ring: "stroke-orange-500", text: "text-orange-500", bg: "bg-orange-500/15", label: "Needs Work" },
  F: { ring: "stroke-risk", text: "text-risk", bg: "bg-risk/15", label: "Critical" },
};

/** Bar color based on the factor's own score percentage */
function factorBarColor(score: number, max: number): string {
  const pct = score / max;
  if (pct >= 0.8) return "bg-safe";
  if (pct >= 0.5) return "bg-chart-2";
  if (pct >= 0.25) return "bg-caution";
  return "bg-risk";
}

function factorDotColor(score: number, max: number): string {
  const pct = score / max;
  if (pct >= 0.8) return "bg-safe";
  if (pct >= 0.5) return "bg-chart-2";
  if (pct >= 0.25) return "bg-caution";
  return "bg-risk";
}

export function HealthScoreCard({ breakdown }: { breakdown: HealthScoreBreakdown }) {
  const [expanded, setExpanded] = useState(false);
  const style = GRADE_COLORS[breakdown.grade] ?? GRADE_COLORS.C;

  // SVG ring params
  const size = 110;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (breakdown.total / 100) * circumference;

  return (
    <Card className="relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5">
      <div className="absolute top-0 right-0 h-32 w-32 bg-primary/3 rounded-full -translate-y-12 translate-x-12 blur-3xl" />
      <CardContent className="pt-5 pb-4 relative">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-medium text-muted-foreground">Financial Health</h3>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger className="cursor-help">
                  <Info className="h-3.5 w-3.5 text-muted-foreground/50" />
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-[220px]">
                  Score based on 5 factors: savings rate, emergency fund, debt, budget discipline, and investments. Each factor is scored 0-20.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${style.bg} ${style.text}`}>
            {style.label}
          </span>
        </div>

        {/* Score Ring + Factor Bars */}
        <div className="flex items-center gap-6 mt-2">
          <div className="relative shrink-0">
            <svg width={size} height={size} className="-rotate-90">
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                className="stroke-muted"
                strokeWidth={strokeWidth}
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                className={style.ring}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference - progress}
                style={{ transition: "stroke-dashoffset 1s ease-out" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-2xl font-bold ${style.text}`}>{breakdown.total}</span>
              <span className="text-[10px] text-muted-foreground font-medium">/ 100</span>
            </div>
          </div>

          {/* Factor bars with better spacing + ghost bar for 0 scores */}
          <div className="flex-1 space-y-2.5">
            {breakdown.factors.map((f) => {
              const pct = (f.score / f.max) * 100;
              const barColor = factorBarColor(f.score, f.max);
              return (
                <div key={f.label} className="flex items-center gap-2">
                  <span className="text-[11px] text-muted-foreground w-[6.5rem] truncate">{f.label}</span>
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden relative">
                    {/* Ghost bar for 0 scores so it's not invisible */}
                    {pct === 0 && (
                      <div className="absolute inset-y-0 left-0 w-1 rounded-full bg-muted-foreground/20" />
                    )}
                    <div
                      className={`h-full rounded-full ${barColor} transition-all duration-700`}
                      style={{ width: `${Math.max(pct, 0)}%` }}
                    />
                  </div>
                  <span className={`text-[10px] font-mono w-8 text-right ${f.score === 0 ? "text-muted-foreground/50" : "text-muted-foreground"}`}>
                    {f.score}/{f.max}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Expand for tips — compact 2-column layout */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mt-3 transition-colors w-full justify-center"
        >
          <Lightbulb className="h-3 w-3" />
          {expanded ? "Hide" : "Show"} tips
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>

        {expanded && (
          <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t pt-2.5">
            {breakdown.factors.map((f) => (
              <div key={f.label} className="flex items-start gap-1.5 min-w-0">
                <div className={`h-1.5 w-1.5 rounded-full mt-1.5 shrink-0 ${factorDotColor(f.score, f.max)}`} />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium truncate">{f.label}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">{f.tip}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
