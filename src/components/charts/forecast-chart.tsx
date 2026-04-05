"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceDot,
  ReferenceArea,
  Label,
} from "recharts";
import type { ForecastDay } from "@/lib/types";

interface ForecastChartProps {
  days: ForecastDay[];
  currencySymbol?: string;
  bufferThreshold?: number;
}

export function ForecastChart({
  days,
  currencySymbol = "$",
  bufferThreshold,
}: ForecastChartProps) {
  const todayIndex = days.findIndex((d) => d.isToday);
  const lowIndex = days.findIndex((d) => d.isLowPoint);
  const minBalance = Math.min(...days.map((d) => d.balance));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={days}
        margin={{ top: 12, right: 12, left: -8, bottom: 0 }}
      >
        <defs>
          <linearGradient id="balanceGrad" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="oklch(0.60 0.22 264)"
              stopOpacity={0.35}
            />
            <stop
              offset="80%"
              stopColor="oklch(0.60 0.22 264)"
              stopOpacity={0.03}
            />
          </linearGradient>
        </defs>
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="oklch(0.5 0 0 / 8%)"
          vertical={false}
        />
        <XAxis
          dataKey="dayLabel"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "oklch(0.556 0 0)", fontSize: 11 }}
          interval={Math.max(Math.floor(days.length / 7) - 1, 0)}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: "oklch(0.556 0 0)", fontSize: 11 }}
          tickFormatter={(v) =>
            `${currencySymbol}${Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`
          }
          width={55}
        />
        <Tooltip
          contentStyle={{
            background: "var(--popover)",
            border: "1px solid var(--border)",
            borderRadius: "10px",
            boxShadow: "0 8px 32px oklch(0 0 0 / 20%)",
            padding: "10px 14px",
          }}
          labelStyle={{
            color: "var(--popover-foreground)",
            fontWeight: 600,
            marginBottom: 4,
          }}
          formatter={(value, _name, entry) => {
            const payload = (entry as { payload: ForecastDay }).payload;
            const events = payload.events;
            const formatted = `${currencySymbol}${Number(value).toLocaleString()}`;
            const context = payload.isLowPoint
              ? bufferThreshold !== undefined && Number(value) >= bufferThreshold
                ? "  ·  Dips lowest here — still safe"
                : "  ·  Lowest point — below buffer"
              : payload.isToday
              ? "  ·  You are here"
              : "";
            return [
              events.length > 0
                ? `${formatted}  ·  ${events.join(", ")}${context}`
                : `${formatted}${context}`,
              "Balance",
            ];
          }}
        />

        {/* Risk zone shading below buffer threshold */}
        {bufferThreshold !== undefined && (
          <ReferenceArea
            y1={bufferThreshold}
            y2={Math.min(minBalance, bufferThreshold) - Math.abs(minBalance) * 0.05}
            fill="oklch(0.645 0.246 16.439)"
            fillOpacity={0.06}
            strokeOpacity={0}
          />
        )}

        {/* Buffer threshold line */}
        {bufferThreshold !== undefined && (
          <ReferenceLine
            y={bufferThreshold}
            stroke="oklch(0.645 0.246 16.439)"
            strokeDasharray="6 4"
            strokeWidth={1.5}
            strokeOpacity={0.5}
          >
            <Label
              value="Safety buffer"
              position="insideTopLeft"
              fill="oklch(0.645 0.246 16.439)"
              fontSize={10}
              opacity={0.7}
              offset={6}
            />
          </ReferenceLine>
        )}

        {/* Today marker */}
        {todayIndex >= 0 && (
          <ReferenceDot
            x={days[todayIndex].dayLabel}
            y={days[todayIndex].balance}
            r={7}
            fill="oklch(0.765 0.177 163.223)"
            stroke="oklch(0.205 0.025 265)"
            strokeWidth={2.5}
          >
            <Label
              value="Today"
              position="top"
              fill="oklch(0.765 0.177 163.223)"
              fontSize={10}
              fontWeight={600}
              offset={10}
            />
          </ReferenceDot>
        )}

        {/* Low point marker */}
        {lowIndex >= 0 && lowIndex !== todayIndex && (
          <ReferenceDot
            x={days[lowIndex].dayLabel}
            y={days[lowIndex].balance}
            r={6}
            fill="oklch(0.645 0.246 16.439)"
            stroke="oklch(0.205 0.025 265)"
            strokeWidth={2.5}
          >
            <Label
              value="Low point"
              position="bottom"
              fill="oklch(0.645 0.246 16.439)"
              fontSize={10}
              fontWeight={600}
              offset={10}
            />
          </ReferenceDot>
        )}

        <Area
          type="monotone"
          dataKey="balance"
          stroke="oklch(0.60 0.22 264)"
          strokeWidth={2.5}
          fill="url(#balanceGrad)"
          name="Balance"
          animationDuration={1200}
          animationEasing="ease-out"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
