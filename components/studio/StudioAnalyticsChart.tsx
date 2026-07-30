"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StreamPlatformConfig } from "../../lib/studio/studioPlatform";

export type StudioChartPoint = {
  label: string;
  chat: number;
  links: number;
  support: number;
};

type Props = {
  data: StudioChartPoint[];
  platform: StreamPlatformConfig;
};

export default function StudioAnalyticsChart({ data, platform }: Props) {
  if (data.length === 0) {
    return (
      <p className="wallet-empty">
        Not enough data for the chart yet. It will fill when a stream starts.
      </p>
    );
  }

  const chatName = platform.chatLabel;
  const primaryStroke = platform.accent;

  return (
    <div className="studio-chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="studioChat" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={primaryStroke} stopOpacity={0.35} />
              <stop offset="100%" stopColor={primaryStroke} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="studioLinks" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00ba7c" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#00ba7c" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="studioRevenue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f91880" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#f91880" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#2f3336" vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#71767b"
            tickLine={false}
            axisLine={false}
            fontSize={12}
          />
          <YAxis
            stroke="#71767b"
            tickLine={false}
            axisLine={false}
            fontSize={12}
            width={36}
          />
          <Tooltip
            contentStyle={{
              background: "#000",
              border: "1px solid #2f3336",
              borderRadius: 12,
              color: "#e7e9ea",
            }}
          />
          <Legend wrapperStyle={{ color: "#aab0b5", fontSize: 12 }} />
          <Area
            type="monotone"
            dataKey="chat"
            name={chatName}
            stroke={primaryStroke}
            fill="url(#studioChat)"
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="links"
            name="Yakalanan link"
            stroke="#00ba7c"
            fill="url(#studioLinks)"
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="support"
            name="Platform gelir sinyali"
            stroke="#f91880"
            fill="url(#studioRevenue)"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
