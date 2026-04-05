"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

const fallback = [
  { month: "Oct", income: 5800, expenses: 4200 },
  { month: "Nov", income: 6100, expenses: 4900 },
  { month: "Dec", income: 6400, expenses: 5800 },
  { month: "Jan", income: 5900, expenses: 4600 },
  { month: "Feb", income: 6240, expenses: 4800 },
  { month: "Mar", income: 6500, expenses: 5000 },
];

export function MonthlyBarChart({ data: propData, currencySymbol = "$" }: { data?: { month: string; income: number; expenses: number }[]; currencySymbol?: string }) {
  const data = propData ?? fallback;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
        barGap={4}
      >
        <defs>
          <linearGradient id="incomeBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(0.765 0.177 163.223)" stopOpacity={0.9} />
            <stop offset="100%" stopColor="oklch(0.765 0.177 163.223)" stopOpacity={0.5} />
          </linearGradient>
          <linearGradient id="expenseBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(0.488 0.243 264.376)" stopOpacity={0.9} />
            <stop offset="100%" stopColor="oklch(0.488 0.243 264.376)" stopOpacity={0.5} />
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
        <Bar
          dataKey="income"
          fill="url(#incomeBarGrad)"
          radius={[4, 4, 0, 0]}
          name="Income"
          animationDuration={1200}
          animationEasing="ease-out"
        />
        <Bar
          dataKey="expenses"
          fill="url(#expenseBarGrad)"
          radius={[4, 4, 0, 0]}
          name="Expenses"
          animationDuration={1200}
          animationEasing="ease-out"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
