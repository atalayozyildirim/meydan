"use client";

import {
  Activity,
  CalendarDays,
  Clock,
  Flame,
  Gauge,
  Gift,
  Radio,
  TrendingUp,
  Tv,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useI18n } from "../../context/I18nContext";
import type { TranslationKey } from "../../lib/util/i18n";
import type {
  DailyBroadcastDetail,
  PlatformChartsPayload,
} from "../../lib/platformApis/streamChartsAnalytics";
import type { StreamPlatformConfig } from "../../lib/studio/studioPlatform";
import { StudioStreamChartsView } from "./StudioStreamChartsView";

type Props = {
  platform: StreamPlatformConfig;
  charts: PlatformChartsPayload;
  embedded?: boolean;
  view?: "full" | "chart" | "daily";
};

type ChartMetric =
  | "subscribers"
  | "followers"
  | "gifts"
  | "viewers"
  | "chat"
  | "uniqueChatters"
  | "averageViewers";

const METRIC_OPTIONS: Array<{ id: ChartMetric; label: string }> = [
  { id: "subscribers", label: "Subscribers" },
  { id: "followers", label: "Followers" },
  { id: "gifts", label: "Gifts" },
  { id: "viewers", label: "Viewers" },
  { id: "chat", label: "Chat" },
  { id: "uniqueChatters", label: "Unique" },
  { id: "averageViewers", label: "Average" },
];

function metricOptionKey(metric: ChartMetric): TranslationKey {
  switch (metric) {
    case "followers":
      return "studio.charts.followers";
    case "gifts":
      return "studio.charts.gifts";
    case "viewers":
      return "studio.charts.viewers";
    case "chat":
      return "studio.charts.chat";
    case "uniqueChatters":
      return "studio.charts.unique";
    case "averageViewers":
      return "studio.charts.average";
    default:
      return "studio.charts.subscribers";
  }
}

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function PlatformMark({ platform }: { platform: StreamPlatformConfig }) {
  const letter =
    platform.id === "twitch" ? "Tw" : platform.id === "youtube" ? "YT" : "K";
  return (
    <span
      className="studio-platform-mark"
      style={{
        borderColor: platform.accent,
        color: platform.accent,
        background: platform.accentSoft,
      }}
      aria-hidden="true"
    >
      {letter}
    </span>
  );
}

function metricValue(day: DailyBroadcastDetail, metric: ChartMetric) {
  switch (metric) {
    case "followers":
      return day.newFollowers;
    case "gifts":
      return day.gifts;
    case "viewers":
      return day.peakViewers;
    case "chat":
      return day.chatMessages;
    case "uniqueChatters":
      return day.uniqueChatters;
    case "averageViewers":
      return day.averageViewers;
    default:
      return day.newSubscribers;
  }
}

function formatCompact(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(Math.max(0, Math.round(value)));
}

function formatAirtime(minutes: number) {
  const safeMinutes = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safeMinutes / 60);
  const rest = safeMinutes % 60;
  if (hours <= 0) return `${rest}m`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

function formatPeakDate(value?: string, locale: "tr" | "en" = "en") {
  if (!value) return "";
  return new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  }).format(new Date(`${value}T12:00:00`));
}

function metricLabelFor(
  metric: ChartMetric,
  labels: PlatformChartsPayload["metricLabels"],
) {
  switch (metric) {
    case "followers":
      return labels.followers;
    case "gifts":
      return labels.gifts;
    case "viewers":
      return labels.viewers;
    case "chat":
      return labels.chat;
    case "uniqueChatters":
      return "Unique chatters";
    case "averageViewers":
      return "Average viewers";
    default:
      return labels.subscribers;
  }
}

export default function StudioStreamCharts({
  platform,
  charts,
  embedded = false,
  view = "full",
}: Props) {
  const { locale, t } = useI18n();
  const {
    totals,
    dailyDetail,
    metricLabels,
    recentEvents,
    profileSummary,
    categories,
  } = charts;
  const initialMetric =
    charts.totals.newSubscribers || charts.totals.newFollowers
      ? "subscribers"
      : charts.totals.chatMessages
        ? "chat"
        : "viewers";
  const [metric, setMetric] = useState<ChartMetric>(initialMetric);
  const [selectedDate, setSelectedDate] = useState(dailyDetail.at(-1)?.date ?? "");

  const selectedDay = useMemo(
    () => dailyDetail.find((day) => day.date === selectedDate) ?? dailyDetail.at(-1),
    [dailyDetail, selectedDate],
  );
  const metricOptions = useMemo(
    () =>
      METRIC_OPTIONS.map((item) => ({
        ...item,
        label: t(metricOptionKey(item.id)),
      })),
    [t],
  );

  const chartRows = dailyDetail.map((day) => ({
    label: day.dayLabel,
    date: day.date,
    value: metricValue(day, metric),
    streams: day.streamsCount,
    subscribers: day.newSubscribers,
    followers: day.newFollowers,
    gifts: day.gifts,
    viewers: day.peakViewers,
    averageViewers: day.averageViewers,
    chat: day.chatMessages,
    uniqueChatters: day.uniqueChatters,
    minutes: day.streamMinutes,
    engagement:
      day.streamMinutes > 0
        ? Math.round((day.chatMessages / Math.max(1, day.streamMinutes)) * 10) / 10
        : 0,
    conversion:
      day.peakViewers > 0
        ? Math.round(((day.newFollowers + day.newSubscribers) / day.peakViewers) * 100)
        : 0,
  }));

  const hasChartData = chartRows.some(
    (row) =>
      row.value > 0 ||
      row.streams > 0 ||
      row.chat > 0 ||
      row.viewers > 0 ||
      row.averageViewers > 0 ||
      row.followers > 0 ||
      row.subscribers > 0 ||
      row.gifts > 0,
  );
  const metricLabel = metricLabelFor(metric, metricLabels);
  const activeDays = dailyDetail.filter((day) => day.streamsCount > 0);
  const bestDay = [...dailyDetail].sort((first, second) => {
    const firstScore =
      first.peakViewers * 3 +
      first.chatMessages +
      first.newFollowers * 5 +
      first.newSubscribers * 8 +
      first.gifts * 3;
    const secondScore =
      second.peakViewers * 3 +
      second.chatMessages +
      second.newFollowers * 5 +
      second.newSubscribers * 8 +
      second.gifts * 3;
    return secondScore - firstScore;
  })[0];
  const chatPerMinute =
    totals.streamMinutes > 0
      ? Math.round((totals.chatMessages / totals.streamMinutes) * 10) / 10
      : 0;
  const retentionScore =
    totals.peakViewers > 0
      ? Math.round((totals.averageViewers / totals.peakViewers) * 100)
      : 0;
  const conversionScore =
    totals.peakViewers > 0
      ? Math.round(
          ((totals.newFollowers + totals.newSubscribers) / totals.peakViewers) * 100,
        )
      : 0;
  const momentum =
    chartRows.length >= 2 ? chartRows.at(-1)!.value - chartRows.at(-2)!.value : 0;
  const professionalInsights = [
    {
      key: "engagement",
      label: t("studio.charts.chatSpeed"),
      value: `${chatPerMinute}/min`,
      detail: `${formatCompact(totals.chatMessages)} ${t("studio.charts.messages")} · ${formatCompact(totals.uniqueChatters)} ${t("studio.charts.uniqueChatters")}`,
      icon: Activity,
    },
    {
      key: "retention",
      label: t("studio.charts.retentionRate"),
      value: `%${retentionScore}`,
      detail: `${formatCompact(totals.averageViewers)} ${t("studio.charts.avg")} / ${formatCompact(totals.peakViewers)} ${t("studio.charts.peak")}`,
      icon: Gauge,
    },
    {
      key: "conversion",
      label: t("studio.charts.conversion"),
      value: `%${conversionScore}`,
      detail: `${formatCompact(totals.newFollowers + totals.newSubscribers)} ${t("studio.charts.newConnections")}`,
      icon: Flame,
    },
    {
      key: "best-day",
      label: t("studio.charts.strongestDay"),
      value: bestDay?.streamsCount ? bestDay.dayLabel : "-",
      detail: bestDay?.streamsCount
        ? `${t("studio.charts.streams", { count: bestDay.streamsCount })} · ${formatCompact(bestDay.chatMessages)} ${t("studio.charts.messages")}`
        : t("studio.charts.waitingData"),
      icon: TrendingUp,
    },
  ];
  const streamChartsStats = [
    {
      key: "followers",
      label: t("studio.charts.followers"),
      value: formatCompact(profileSummary.followers),
      detail: t("studio.charts.newFollowers", {
        count: formatNumber(totals.newFollowers),
      }),
      icon: UserPlus,
    },
    {
      key: "peak",
      label: t("studio.charts.peakViewers"),
      value: formatCompact(profileSummary.peakViewers),
      detail:
        formatPeakDate(profileSummary.peakViewersDate, locale) ||
        t("studio.charts.waitingData"),
      icon: Radio,
    },
    {
      key: "average",
      label: t("studio.charts.average"),
      value: formatCompact(profileSummary.averageViewers),
      detail: t("studio.charts.streamAverage"),
      icon: Users,
    },
    {
      key: "airtime",
      label: t("studio.charts.airtime"),
      value: `${formatAirtime(profileSummary.airtimeMinutesPerDay)} ${t("studio.charts.perDay")}`,
      detail: t("studio.charts.totalHours", {
        count: formatNumber(Math.round(profileSummary.airtimeMinutes / 60)),
      }),
      icon: Clock,
    },
    {
      key: "active",
      label: t("studio.charts.activeDaysLabel"),
      value: formatNumber(profileSummary.activeDays),
      detail: t("studio.charts.lastDays", { days: charts.windowDays }),
      icon: CalendarDays,
    },
  ];

  const kpiCards = [
    {
      key: "streams",
      label: metricLabels.streams,
      value: totals.streamsCount,
      icon: Tv,
    },
    {
      key: "subscribers",
      label: t("studio.charts.totalSubscribers7d"),
      value: totals.newSubscribers,
      icon: Users,
    },
    {
      key: "followers",
      label: t("studio.charts.totalFollowers7d"),
      value: totals.newFollowers,
      icon: UserPlus,
    },
    {
      key: "gifts",
      label: t("studio.charts.totalGifts7d"),
      value: totals.gifts,
      icon: Gift,
    },
    {
      key: "viewers",
      label: t("studio.charts.peakViewers"),
      value: totals.peakViewers,
      icon: Radio,
    },
    {
      key: "minutes",
      label: t("studio.charts.streamDuration"),
      value: totals.streamMinutes,
      icon: Clock,
      suffix: t("studio.charts.minuteSuffix"),
    },
  ];
  const categoryRows = categories.map((category, index) => {
    const minutes = Math.max(1, category.airtimeMinutes || 0);
    const chatRate = Math.round(((category.chatMessages ?? 0) / minutes) * 10) / 10;
    const efficiency =
      category.airtimeMinutes > 0
        ? Math.round((category.peakViewers / category.airtimeMinutes) * 60)
        : category.peakViewers;
    return {
      ...category,
      rank: index + 1,
      chatRate,
      efficiency,
      lastStreamLabel: category.lastStreamAt
        ? new Intl.DateTimeFormat("tr-TR", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          }).format(new Date(category.lastStreamAt))
        : "-",
    };
  });
  const categoryLeader = categoryRows[0];
  const categoryMover = [...categoryRows].sort(
    (first, second) => second.efficiency - first.efficiency,
  )[0];
  const categoryInsightCards = [
    {
      key: "leader",
      label: "Main category",
      value: categoryLeader?.name ?? "-",
      detail: categoryLeader
        ? `${formatAirtime(categoryLeader.airtimeMinutes)} airtime · ${formatCompact(categoryLeader.peakViewers)} peak`
        : "Waiting for category data",
    },
    {
      key: "efficient",
      label: "Most efficient",
      value: categoryMover?.name ?? "-",
      detail: categoryMover
        ? `${formatCompact(categoryMover.efficiency)} viewers/hour potential`
        : "Waiting for stream history",
    },
    {
      key: "mix",
      label: "Category mix",
      value: `${categoryRows.length}`,
      detail:
        categoryRows.length > 1
          ? `${categoryRows
              .slice(0, 3)
              .map((item) => item.name)
              .join(" / ")}`
          : "Not enough data for new category tests",
    },
  ];

  const showChart = view === "full" || view === "chart";
  const showDaily = view === "full" || view === "daily";
  const showEvents = view === "full" || view === "chart";

  return (
    <StudioStreamChartsView
      model={{
        METRIC_OPTIONS: metricOptions,
        PlatformMark,
        activeDays,
        bestDay,
        categories,
        categoryInsightCards,
        categoryRows,
        chartRows,
        chatPerMinute,
        charts,
        conversionScore,
        dailyDetail,
        embedded,
        eventLabel,
        formatAirtime,
        formatCompact,
        formatNumber,
        formatPeakDate,
        formatTime,
        hasChartData,
        kpiCards,
        metric,
        metricLabel,
        metricLabelFor,
        metricLabels,
        metricValue,
        momentum,
        platform,
        professionalInsights,
        profileSummary,
        recentEvents,
        retentionScore,
        selectedDate,
        selectedDay,
        setMetric,
        setSelectedDate,
        showChart,
        showDaily,
        showEvents,
        streamChartsStats,
        totals,
        view,
      }}
    />
  );
}

function eventLabel(kind: string) {
  switch (kind) {
    case "follow":
      return "Follow";
    case "sub":
      return "Subscription";
    case "gift":
      return "Gift";
    case "raid":
      return "Raid";
    case "viewer":
      return "Viewer";
    case "stream_start":
      return "Stream started";
    case "stream_end":
      return "Stream ended";
    default:
      return "Event";
  }
}
