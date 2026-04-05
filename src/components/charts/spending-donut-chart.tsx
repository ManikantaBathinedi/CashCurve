"use client";

import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

interface DonutDatum {
  name: string;
  value: number;
  color: string;
}

const fallback: DonutDatum[] = [
  { name: "Housing", value: 1800, color: "oklch(0.488 0.243 264.376)" },
  { name: "Food & Dining", value: 920, color: "oklch(0.765 0.177 163.223)" },
  { name: "Transport", value: 480, color: "oklch(0.769 0.188 70.08)" },
  { name: "Shopping", value: 650, color: "oklch(0.627 0.265 303.9)" },
  { name: "Subscriptions", value: 287, color: "oklch(0.645 0.246 16.439)" },
  { name: "Other", value: 363, color: "oklch(0.556 0 0)" },
];

export function SpendingDonutChart({ data: propData, currencySymbol = "$" }: { data?: DonutDatum[]; currencySymbol?: string }) {
  const data = propData ?? fallback;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius="55%"
          outerRadius="85%"
          paddingAngle={3}
          dataKey="value"
          animationDuration={1200}
          animationEasing="ease-out"
          stroke="none"
        >
          {data.map((entry, index) => (
            <Cell key={index} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            background: "var(--popover)",
            border: "1px solid var(--border)",
            borderRadius: "8px",
            boxShadow: "0 8px 32px oklch(0 0 0 / 20%)",
          }}
          itemStyle={{ color: "var(--popover-foreground)", fontSize: 13 }}
          formatter={(value) => [`${currencySymbol}${Number(value).toLocaleString()}`, ""]}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function SpendingLegend({ data: propData, currencySymbol = "$" }: { data?: DonutDatum[]; currencySymbol?: string }) {
  const data = propData ?? fallback;
  const total = data.reduce((sum, d) => sum + d.value, 0);
  return (
    <div className="space-y-3">
      {data.map((item) => {
        const pct = Math.round((item.value / total) * 100);
        return (
          <div key={item.name} className="flex items-center gap-3">
            <div
              className="h-3 w-3 rounded-full shrink-0"
              style={{ background: item.color }}
            />
            <div className="flex-1 flex items-center justify-between">
              <span className="text-sm">{item.name}</span>
              <div className="text-right">
                <span className="text-sm font-mono font-medium">
                  {currencySymbol}{item.value.toLocaleString()}
                </span>
                <span className="text-xs text-muted-foreground ml-2">
                  {pct}%
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
