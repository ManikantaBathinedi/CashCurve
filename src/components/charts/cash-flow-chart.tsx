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

interface ChartDatum {
  month: string;
  income: number;
  expenses: number;
}

const fallback: ChartDatum[] = [
  { month: "Oct", income: 5800, expenses: 4200 },
  { month: "Nov", income: 6100, expenses: 4900 },
  { month: "Dec", income: 6400, expenses: 5800 },
  { month: "Jan", income: 5900, expenses: 4600 },
  { month: "Feb", income: 6240, expenses: 4800 },
  { month: "Mar", income: 6500, expenses: 5000 },
];

export function CashFlowChart({ data: propData, currencySymbol = "$" }: { data?: ChartDatum[]; currencySymbol?: string }) {
  const data = propData ?? fallback;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(0.765 0.177 163.223)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="oklch(0.765 0.177 163.223)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(0.645 0.246 16.439)" stopOpacity={0.2} />
            <stop offset="100%" stopColor="oklch(0.645 0.246 16.439)" stopOpacity={0} />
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
          dataKey="income"
          stroke="oklch(0.765 0.177 163.223)"
          strokeWidth={2}
          fill="url(#incomeGrad)"
          name="Income"
          animationDuration={1500}
          animationEasing="ease-out"
        />
        <Area
          type="monotone"
          dataKey="expenses"
          stroke="oklch(0.645 0.246 16.439)"
          strokeWidth={2}
          fill="url(#expenseGrad)"
          name="Expenses"
          animationDuration={1500}
          animationEasing="ease-out"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
