"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const fallback = [
  { month: "Oct", food: 780, transport: 420, shopping: 550, subscriptions: 280 },
  { month: "Nov", food: 850, transport: 390, shopping: 620, subscriptions: 280 },
  { month: "Dec", food: 1100, transport: 450, shopping: 900, subscriptions: 285 },
  { month: "Jan", food: 790, transport: 410, shopping: 580, subscriptions: 285 },
  { month: "Feb", food: 860, transport: 460, shopping: 610, subscriptions: 287 },
  { month: "Mar", food: 920, transport: 480, shopping: 650, subscriptions: 287 },
];

interface TrendDatum {
  month: string;
  [category: string]: string | number;
}

interface TrendLine {
  key: string;
  color: string;
  name: string;
}

const defaultLines: TrendLine[] = [
  { key: "food", color: "oklch(0.765 0.177 163.223)", name: "Food & Dining" },
  { key: "transport", color: "oklch(0.769 0.188 70.08)", name: "Transport" },
  { key: "shopping", color: "oklch(0.627 0.265 303.9)", name: "Shopping" },
  { key: "subscriptions", color: "oklch(0.645 0.246 16.439)", name: "Subscriptions" },
];

export function SpendingTrendChart({
  data: propData,
  lines: propLines,
  currencySymbol,
}: {
  data?: TrendDatum[];
  lines?: TrendLine[];
  currencySymbol?: string;
}) {
  const data = propData ?? fallback;
  const lines = propLines ?? defaultLines;
  const sym = currencySymbol ?? "$";
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="oklch(0.5 0 0 / 10%)"
          vertical={false}
        />
        <XAxis
          dataKey="month"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "oklch(0.556 0 0)", fontSize: 12 }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: "oklch(0.556 0 0)", fontSize: 12 }}
          tickFormatter={(v) => `${sym}${v}`}
        />
        <Tooltip
          contentStyle={{
            background: "var(--popover)",
            border: "1px solid var(--border)",
            borderRadius: "8px",
            boxShadow: "0 8px 32px oklch(0 0 0 / 20%)",
          }}
          labelStyle={{ color: "var(--popover-foreground)", fontWeight: 600 }}
          itemStyle={{ color: "var(--muted-foreground)", fontSize: 13 }}
          formatter={(value) => [`${sym}${Number(value).toLocaleString()}`, ""]}
        />
        {lines.map((line) => (
          <Line
            key={line.key}
            type="monotone"
            dataKey={line.key}
            stroke={line.color}
            strokeWidth={2}
            dot={false}
            name={line.name}
            animationDuration={1500}
            animationEasing="ease-out"
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
