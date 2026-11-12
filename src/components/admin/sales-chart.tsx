"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatIDR, formatNumber } from "@/lib/utils";

export function SalesChart({
  data,
}: {
  data: Array<{ label: string; omzet: number; transaksi: number }>;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="omzetFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "#64748b" }}
            dy={6}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "#94a3b8" }}
            tickFormatter={(value: number) =>
              value >= 1_000_000
                ? `${(value / 1_000_000).toFixed(1)}jt`
                : value >= 1_000
                  ? `${Math.round(value / 1_000)}rb`
                  : String(value)
            }
            width={44}
          />
          <Tooltip
            formatter={(value, name) => [
              name === "omzet" ? formatIDR(Number(value)) : formatNumber(Number(value)),
              name === "omzet" ? "Omzet" : "Transaksi",
            ]}
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #e2e8f0",
              fontSize: 12,
              boxShadow: "0 8px 24px rgba(15,23,42,.08)",
            }}
          />
          <Area
            type="monotone"
            dataKey="omzet"
            stroke="#059669"
            strokeWidth={2}
            fill="url(#omzetFill)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, fill: "#fff", stroke: "#059669" }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
