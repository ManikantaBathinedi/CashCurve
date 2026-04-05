"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const fallback = [
  { month: "Oct", value: 13800 },
  { month: "Nov", value: 14200 },
  { month: "Dec", value: 14650 },
  { month: "Jan", value: 14900 },
  { month: "Feb", value: 15270 },
  { month: "Mar", value: 15270 },
];

export function NetWorthChart({ data: propData, currencySymbol = "$" }: { data?: { month: string; value: number }[]; currencySymbol?: string }) {
  const data = propData ?? fallback;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="netWorthGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(0.488 0.243 264.376)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="oklch(0.488 0.243 264.376)" stopOpacity={0} />
          </linearGradient>
        </defs>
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
          tickFormatter={(v) => `${currencySymbol}${(v / 1000).toFixed(0)}k`}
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
          formatter={(value) => [`${currencySymbol}${Number(value).toLocaleString()}`, ""]}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke="oklch(0.488 0.243 264.376)"
          strokeWidth={2}
          fill="url(#netWorthGrad)"
          name="Net Worth"
          animationDuration={1500}
          animationEasing="ease-out"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
