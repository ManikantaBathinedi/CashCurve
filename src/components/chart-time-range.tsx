"use client";

import { useState } from "react";

export type TimeRange = "3M" | "6M" | "1Y" | "ALL";

const ranges: { value: TimeRange; label: string }[] = [
  { value: "3M", label: "3M" },
  { value: "6M", label: "6M" },
  { value: "1Y", label: "1Y" },
  { value: "ALL", label: "All" },
];

export function ChartTimeRange({
  value,
  onChange,
}: {
  value: TimeRange;
  onChange: (v: TimeRange) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-lg border border-border/50 bg-muted/30 p-0.5 gap-0.5">
      {ranges.map((r) => (
        <button
          key={r.value}
          onClick={() => onChange(r.value)}
          className={`px-3 py-1 text-xs font-medium rounded-md transition-all duration-200 ${
            value === r.value
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
          }`}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

export function useTimeRange(defaultRange: TimeRange = "6M") {
  const [range, setRange] = useState<TimeRange>(defaultRange);

  const monthCount = range === "3M" ? 3 : range === "6M" ? 6 : range === "1Y" ? 12 : Infinity;

  function sliceByRange<T>(data: T[]): T[] {
    if (monthCount >= data.length) return data;
    return data.slice(-monthCount);
  }

  return { range, setRange, sliceByRange };
}
