"use client";

import {
  Clock,
  Gift,
  ImageIcon,
  Radio,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useI18n } from "../../context/I18nContext";
import type {
  DailyBroadcastDetail,
  PlatformChartsPayload,
} from "../../lib/platformApis/streamChartsAnalytics";
import type { StreamPlatformConfig } from "../../lib/studio/studioPlatform";

type StudioStreamChartsViewModel = Record<string, any> & {
  METRIC_OPTIONS: Array<{ id: string; label: string }>;
  categories: Array<Record<string, any>>;
  chartRows: Array<Record<string, any>>;
  charts: PlatformChartsPayload;
  dailyDetail: DailyBroadcastDetail[];
  embedded: boolean;
  kpiCards: Array<Record<string, any>>;
  platform: StreamPlatformConfig;
  professionalInsights: Array<Record<string, any>>;
  recentEvents: Array<Record<string, any>>;
  selectedDay?: DailyBroadcastDetail;
  streamChartsStats: Array<Record<string, any>>;
  view: "full" | "chart" | "daily";
};

export function StudioStreamChartsView({
  model,
}: {
  model: StudioStreamChartsViewModel;
}) {
  const { t } = useI18n();
  const {
    METRIC_OPTIONS,
    PlatformMark,
    activeDays,
    categories,
    categoryInsightCards,
    categoryRows,
    chartRows,
    chatPerMinute,
    charts,
    dailyDetail,
    embedded,
    eventLabel,
    formatAirtime,
    formatCompact,
    formatTime,
    hasChartData,
    kpiCards,
    metric,
    metricLabel,
    momentum,
    platform,
    professionalInsights,
    recentEvents,
    selectedDay,
    setMetric,
    setSelectedDate,
    showChart,
    showDaily,
    showEvents,
    streamChartsStats,
    view,
  } = model;
  return (
    <div
      className={`studio-streamcharts studio-streamcharts-${view}${embedded ? " studio-streamcharts-embedded" : ""}`}
    >
      {!embedded && (
        <div className="studio-streamcharts-head">
          <div className="studio-streamcharts-platform-id">
            <PlatformMark platform={platform} />
            <div>
              <p className="eyebrow">{t("studio.charts.streamAnalyze")}</p>
              <h2>
                {platform.label}
                {platform.handle ? ` · @${platform.handle}` : ""}
              </h2>
            </div>
          </div>
          <span
            className="studio-streamcharts-badge"
            style={{ borderColor: platform.accent, color: platform.accent }}
          >
            {t("studio.charts.lastDays", { days: charts.windowDays })}
          </span>
        </div>
      )}
      {embedded && (
        <p className="eyebrow studio-streamcharts-embedded-head">
          {t("studio.charts.streamAnalyticsDays", { days: charts.windowDays })}
        </p>
      )}

      {showChart && (
        <>
          <section className="studio-stream-profile">
            <div className="studio-stream-profile-head">
              <div>
                <p className="eyebrow">{t("studio.charts.channelScore")}</p>
                <h3>
                  {t("studio.charts.streamPerformance", {
                    platform: platform.label,
                  })}
                </h3>
              </div>
              <span style={{ borderColor: platform.accent, color: platform.accent }}>
                {t("studio.charts.lastDays", { days: charts.windowDays })}
              </span>
            </div>
            <div className="studio-stream-profile-grid">
              {streamChartsStats.map((item) => {
                const Icon = item.icon;
                return (
                  <article className="studio-stream-profile-stat" key={item.key}>
                    <div>
                      <Icon aria-hidden="true" style={{ color: platform.accent }} />
                      <span>{item.label}</span>
                    </div>
                    <strong>{item.value}</strong>
                    <small>{item.detail}</small>
                  </article>
                );
              })}
            </div>
          </section>

          <div className="studio-kpi-grid studio-kpi-grid-spacious">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <article key={card.key} className="studio-kpi-card">
                  <Icon aria-hidden="true" style={{ color: platform.accent }} />
                  <div>
                    <span>{card.label}</span>
                    <strong>
                      {card.value}
                      {"suffix" in card && card.suffix ? card.suffix : ""}
                    </strong>
                  </div>
                </article>
              );
            })}
          </div>

          <section className="studio-platform-chart-panel studio-platform-chart-full studio-main-analytics-card">
            <div className="studio-chart-title-row">
              <div>
                <p className="eyebrow">
                  {t("studio.charts.dailyMetric", { metric: metricLabel })}
                </p>
                <h3>{t("studio.charts.performanceTrend")}</h3>
              </div>
              <span>
                {momentum >= 0 ? "+" : ""}
                {formatCompact(momentum)} {t("studio.charts.lastDay")}
              </span>
            </div>
            <div className="studio-chart-metric-tabs" role="tablist">
              {METRIC_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={metric === item.id}
                  className={`studio-chart-metric-tab${metric === item.id ? " active" : ""}`}
                  style={
                    metric === item.id
                      ? { borderColor: platform.accent, color: "#e7e9ea" }
                      : undefined
                  }
                  onClick={() => setMetric(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {hasChartData ? (
              <div className="studio-chart-wrap studio-platform-chart studio-daily-bar-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartRows}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#2f3336" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#71767b"
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                    />
                    <YAxis
                      stroke="#71767b"
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                      width={32}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#000",
                        border: "1px solid #2f3336",
                        borderRadius: 12,
                        color: "#e7e9ea",
                      }}
                      formatter={(value, _name, item) => {
                        const payload = item.payload as (typeof chartRows)[number];
                        return [
                          `${value ?? 0} · ${payload.streams} streams`,
                          metricLabel,
                        ];
                      }}
                    />
                    <Legend wrapperStyle={{ display: "none" }} />
                    <Bar
                      dataKey="value"
                      name={metricLabel}
                      fill={platform.accent}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={48}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="wallet-empty studio-chart-empty">
                {t("studio.charts.noDailyData")}
              </p>
            )}
          </section>

          <div className="studio-professional-grid">
            {professionalInsights.map((item) => {
              const Icon = item.icon;
              return (
                <article className="studio-professional-card" key={item.key}>
                  <Icon aria-hidden="true" style={{ color: platform.accent }} />
                  <div>
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                    <small>{item.detail}</small>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="studio-advanced-chart-grid">
            <section className="studio-platform-chart-panel studio-advanced-chart-panel">
              <div className="studio-chart-title-row">
                <p className="eyebrow">{t("studio.charts.viewerTrend")}</p>
                <span>
                  {t("studio.charts.activeDays", { count: activeDays.length })}
                </span>
              </div>
              <div className="studio-chart-wrap studio-advanced-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartRows}
                    margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#2f3336" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#71767b"
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                    />
                    <YAxis
                      stroke="#71767b"
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                      width={32}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#000",
                        border: "1px solid #2f3336",
                        borderRadius: 12,
                        color: "#e7e9ea",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="viewers"
                      name="Peak"
                      stroke={platform.accent}
                      strokeWidth={3}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="averageViewers"
                      name="Average"
                      stroke="#00ba7c"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="studio-platform-chart-panel studio-advanced-chart-panel">
              <div className="studio-chart-title-row">
                <p className="eyebrow">{t("studio.charts.engagementDensity")}</p>
                <span>{chatPerMinute}/min</span>
              </div>
              <div className="studio-chart-wrap studio-advanced-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartRows}
                    margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#2f3336" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#71767b"
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                    />
                    <YAxis
                      stroke="#71767b"
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                      width={32}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#000",
                        border: "1px solid #2f3336",
                        borderRadius: 12,
                        color: "#e7e9ea",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="chat"
                      name="Chat"
                      stroke="#1d9bf0"
                      fill="#1d9bf0"
                      fillOpacity={0.2}
                    />
                    <Area
                      type="monotone"
                      dataKey="uniqueChatters"
                      name="Unique chatters"
                      stroke={platform.accent}
                      fill={platform.accent}
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          <section className="studio-category-section">
            <div className="studio-chart-title-row">
              <div>
                <p className="eyebrow">{t("studio.charts.streamCategories")}</p>
                <h3>{t("studio.charts.categoryPerformance")}</h3>
              </div>
              <span>
                {categories.length
                  ? t("studio.charts.categories", { count: categories.length })
                  : t("studio.charts.waitingData")}
              </span>
            </div>
            {categories.length > 0 ? (
              <>
                <div className="studio-category-insight-grid">
                  {categoryInsightCards.map((item: Record<string, any>) => (
                    <article key={item.key}>
                      <span>{item.label}</span>
                      <strong>{item.value}</strong>
                      <small>{item.detail}</small>
                    </article>
                  ))}
                </div>
                <div className="studio-category-table" role="table">
                  <div className="studio-category-table-row head" role="row">
                    <span>{t("studio.charts.category")}</span>
                    <span>{t("studio.charts.lastStream")}</span>
                    <span>{t("studio.charts.duration")}</span>
                    <span>{t("studio.charts.chatPerMin")}</span>
                    <span>{t("studio.charts.efficiency")}</span>
                  </div>
                  {categoryRows.map((category: Record<string, any>) => (
                    <div
                      className="studio-category-table-row"
                      role="row"
                      key={`row-${category.id}`}
                    >
                      <strong>
                        #{category.rank} {category.name}
                      </strong>
                      <span>{category.lastStreamLabel}</span>
                      <span>{formatAirtime(category.airtimeMinutes)}</span>
                      <span>{category.chatRate}</span>
                      <span>{formatCompact(category.efficiency)}</span>
                    </div>
                  ))}
                </div>
                <div className="studio-category-grid">
                  {categories.map((category, index) => (
                    <article className="studio-category-card" key={category.id}>
                      <div className="studio-category-media">
                        {category.imageUrl ? (
                          <img
                            src={category.imageUrl}
                            alt={category.name}
                            loading="lazy"
                          />
                        ) : (
                          <div
                            className="studio-category-fallback"
                            style={{
                              background: `linear-gradient(135deg, ${platform.accent}, #16181c ${55 + index * 4}%)`,
                            }}
                          >
                            <ImageIcon aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="studio-category-copy">
                        <span>#{index + 1}</span>
                        <h4>{category.name}</h4>
                        <div className="studio-category-metrics">
                          <strong>{formatAirtime(category.airtimeMinutes)}</strong>
                          <small>
                            {t("studio.charts.streams", {
                              count: category.streamCount,
                            })}
                          </small>
                          <small>
                            {formatCompact(category.averageViewers)}{" "}
                            {t("studio.charts.avg")}
                          </small>
                          <small>
                            {formatCompact(category.peakViewers)}{" "}
                            {t("studio.charts.peak")}
                          </small>
                        </div>
                        <div
                          className="studio-category-share"
                          aria-label={t("studio.charts.airtimeAria", {
                            share: category.share,
                          })}
                        >
                          <i
                            style={{
                              width: `${Math.max(4, category.share)}%`,
                              background: platform.accent,
                            }}
                          />
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <p className="wallet-empty studio-chart-empty">
                {t("studio.charts.waitingCategory")}
              </p>
            )}
          </section>
        </>
      )}

      {showDaily && (
        <section className="studio-daily-broadcasts">
          <div className="studio-daily-broadcasts-head">
            <p className="eyebrow">{t("studio.charts.dailyDetail")}</p>
            <span className="copy">{t("studio.charts.dailyDetailCopy")}</span>
          </div>

          <div className="studio-daily-picker">
            {dailyDetail.map((day) => {
              const active = day.date === selectedDay?.date;
              const hasActivity =
                day.streamsCount > 0 ||
                day.newSubscribers > 0 ||
                day.newFollowers > 0 ||
                day.gifts > 0;
              return (
                <button
                  key={day.date}
                  type="button"
                  className={`studio-daily-pill${active ? " active" : ""}${hasActivity ? " has-data" : ""}`}
                  style={active ? { borderColor: platform.accent } : undefined}
                  onClick={() => setSelectedDate(day.date)}
                >
                  <strong>{day.dayLabel}</strong>
                  <span>{t("studio.charts.streams", { count: day.streamsCount })}</span>
                  <small>
                    {t("studio.charts.subscribersDelta", {
                      count: day.newSubscribers,
                    })}
                  </small>
                </button>
              );
            })}
          </div>

          {selectedDay && (
            <div className="studio-daily-detail-card">
              <header className="studio-daily-detail-head">
                <div>
                  <h3>{selectedDay.dayLabel}</h3>
                  <p className="copy">
                    {t("studio.charts.streams", {
                      count: selectedDay.streamsCount,
                    })}{" "}
                    · {selectedDay.streamMinutes}
                    {t("studio.charts.minuteSuffix")} · {selectedDay.chatMessages}{" "}
                    {t("studio.charts.messages")}
                  </p>
                </div>
                <div className="studio-daily-detail-stats">
                  <article>
                    <span>{t("studio.charts.subscribers")}</span>
                    <strong style={{ color: platform.accent }}>
                      +{selectedDay.newSubscribers}
                    </strong>
                  </article>
                  <article>
                    <span>{t("studio.charts.followers")}</span>
                    <strong>+{selectedDay.newFollowers}</strong>
                  </article>
                  <article>
                    <span>{t("studio.charts.gifts")}</span>
                    <strong>{selectedDay.gifts}</strong>
                  </article>
                  <article>
                    <span>{t("studio.charts.peakViewers")}</span>
                    <strong>{selectedDay.peakViewers}</strong>
                  </article>
                  <article>
                    <span>{t("studio.charts.raid")}</span>
                    <strong>{selectedDay.raids}</strong>
                  </article>
                </div>
              </header>

              {selectedDay.sessions.length > 0 ? (
                <ul className="studio-session-list">
                  {selectedDay.sessions.map((session) => (
                    <li key={session.id} className="studio-session-item">
                      <div className="studio-session-time">
                        <Clock aria-hidden="true" />
                        <div>
                          <strong>
                            {formatTime(session.startedAt)} –{" "}
                            {formatTime(session.endedAt)}
                          </strong>
                          <small>
                            {t("studio.charts.sessionDuration", {
                              count: session.durationMinutes,
                            })}
                          </small>
                        </div>
                      </div>
                      <div className="studio-session-metrics">
                        <span>
                          <Users aria-hidden="true" />{" "}
                          {t("studio.charts.subscribersDelta", {
                            count: session.newSubscribers,
                          })}
                        </span>
                        <span>
                          <UserPlus aria-hidden="true" />{" "}
                          {t("studio.charts.followsDelta", {
                            count: session.newFollowers,
                          })}
                        </span>
                        <span>
                          <Gift aria-hidden="true" />{" "}
                          {t("studio.charts.giftsCount", {
                            count: session.gifts,
                          })}
                        </span>
                        <span>
                          <Radio aria-hidden="true" />{" "}
                          {t("studio.charts.viewersCount", {
                            count: session.peakViewers,
                          })}
                        </span>
                        <span>
                          <TrendingUp aria-hidden="true" />{" "}
                          {t("studio.charts.messagesCount", {
                            count: session.chatMessages,
                          })}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="wallet-empty">{t("studio.charts.noSession")}</p>
              )}
            </div>
          )}
        </section>
      )}

      {showEvents && recentEvents.length > 0 && (
        <div className="studio-platform-events">
          <p className="eyebrow">{t("studio.charts.recentEvents")}</p>
          <ul>
            {recentEvents.map((item) => (
              <li key={item.id}>
                <span className={`studio-event-kind kind-${item.kind}`}>
                  {eventLabel(item.kind)}
                </span>
                <strong>{item.viewerName || t("studio.viewer")}</strong>
                {item.message && <small>{item.message}</small>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
