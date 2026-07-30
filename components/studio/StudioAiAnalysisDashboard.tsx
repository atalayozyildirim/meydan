"use client";

import { BarChart3, BrainCircuit, CheckCircle2, MessageCircle } from "lucide-react";
import type { CSSProperties } from "react";
import { useI18n } from "../../context/I18nContext";
import type { StudioStrategyDashboard } from "../../lib/studio/studioInsights";
import type { WebAiState } from "../../util/studio/dashboardTypes";
import { toneClass } from "../../util/studio/dashboardUtils";
import { ServerAiAnalysisButton } from "./ServerAiAnalysisButton";

function StudioAiBarList({
  title,
  items,
}: {
  title: string;
  items: StudioStrategyDashboard["charts"]["engagementMix"];
}) {
  return (
    <section className="studio-ai-chart-card">
      <div className="studio-ai-chart-head">
        <span>{title}</span>
      </div>
      <div className="studio-ai-bar-list">
        {items.map((item) => (
          <div
            className={`studio-ai-bar-row ${toneClass(item.tone)}`}
            key={item.label}
            style={{ "--bar-index": items.indexOf(item) } as CSSProperties}
          >
            <div>
              <span>{item.label}</span>
              <strong>{item.display}</strong>
            </div>
            <i aria-hidden="true">
              <b style={{ width: `${Math.max(4, Math.min(100, item.value))}%` }} />
            </i>
          </div>
        ))}
      </div>
    </section>
  );
}

export function StudioAiAnalysisDashboard({
  dashboard,
  webAi,
  accent,
  updatedAt,
  creatorId,
  platformId,
  user,
}: {
  dashboard: StudioStrategyDashboard;
  webAi: WebAiState;
  accent: string;
  updatedAt: string;
  creatorId?: string;
  platformId?: string;
  user?: { getIdToken?: () => Promise<string> } | null;
}) {
  const { t } = useI18n();
  const loading = webAi.status === "loading" || webAi.status === "running";
  const statusLabel =
    webAi.status === "ready"
      ? webAi.markdown
        ? t("studio.ai.webReady")
        : t("studio.ai.ready")
      : loading
        ? t("studio.ai.preparing")
        : webAi.status === "error"
          ? t("studio.ai.modelError")
          : t("studio.ai.local");

  return (
    <div className="studio-ai-executive">
      <div className="studio-ai-executive-head">
        <div>
          <p className="eyebrow">
            <BrainCircuit
              aria-hidden="true"
              style={{ display: "inline", width: 14, height: 14 }}
            />{" "}
            {t("studio.ai.support")}
          </p>
          <h2>{t("studio.ai.title")}</h2>
          <p className="copy studio-ai-sub">{t("studio.ai.copy", { updatedAt })}</p>
        </div>
        <ServerAiAnalysisButton
          creatorId={creatorId}
          platformId={platformId}
          user={user}
        />
        <div className="studio-ai-status-chip" style={{ borderColor: accent }}>
          <span
            className={
              loading ? "studio-ai-status-dot loading" : "studio-ai-status-dot"
            }
            style={{ background: accent }}
            aria-hidden="true"
          />
          <strong>{statusLabel}</strong>
          <small>{webAi.detail || webAi.model || t("studio.ai.localReady")}</small>
          {loading && (
            <div className="studio-ai-loader" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          )}
          {loading && (
            <progress
              value={webAi.progress}
              max={100}
              aria-label={t("studio.ai.loadingStatus")}
            />
          )}
        </div>
      </div>

      {webAi.error && <p className="feed-warning studio-ai-error">{webAi.error}</p>}

      <section className="studio-ai-overview-card">
        <div
          className="studio-ai-score-ring"
          style={{ "--score": dashboard.overview.score } as CSSProperties}
        >
          <strong>{dashboard.overview.score}</strong>
          <span>/100</span>
        </div>
        <div>
          <span>{t("studio.ai.streamScore")}</span>
          <h3>{dashboard.overview.verdict}</h3>
          <p>{dashboard.overview.dataCoverage}</p>
        </div>
        <div className="studio-ai-used-signals">
          {dashboard.overview.usedSignals.map((signal) => (
            <span key={signal}>{signal}</span>
          ))}
        </div>
      </section>

      <div className="studio-ai-kpi-grid">
        {dashboard.metrics.map((metric) => (
          <article
            className={`studio-ai-kpi ${toneClass(metric.tone)}`}
            key={metric.id}
            style={
              {
                "--kpi-index": dashboard.metrics.indexOf(metric),
              } as CSSProperties
            }
          >
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <div>
              <small>{metric.detail}</small>
              <em>{metric.badge}</em>
            </div>
          </article>
        ))}
      </div>

      <div className="studio-ai-signal-row" aria-label={t("studio.ai.signalsAria")}>
        {dashboard.signals.map((signal) => (
          <span
            className={`studio-ai-signal-chip ${toneClass(signal.tone)}`}
            key={signal.id}
          >
            {signal.label}
          </span>
        ))}
      </div>

      <div className="studio-ai-chart-grid">
        <StudioAiBarList
          title={t("studio.ai.engagementDistribution")}
          items={dashboard.charts.engagementMix}
        />
        <StudioAiBarList
          title={t("studio.ai.growthFunnel")}
          items={dashboard.charts.growthFunnel}
        />
        <section className="studio-ai-chart-card">
          <div className="studio-ai-chart-head">
            <span>{t("studio.ai.dailyTrend")}</span>
          </div>
          <div className="studio-ai-spark-grid">
            {dashboard.charts.dailyTrend.map((item) => (
              <div
                className={`studio-ai-spark ${toneClass(item.tone)}`}
                key={item.label}
                style={
                  {
                    "--spark-index": dashboard.charts.dailyTrend.indexOf(item),
                  } as CSSProperties
                }
              >
                <i
                  style={{ height: `${Math.max(6, item.value)}%` }}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
                <small>{item.display}</small>
              </div>
            ))}
          </div>
        </section>
      </div>

      {dashboard.risks.length > 0 && (
        <section className="studio-ai-risk-strip">
          {dashboard.risks.map((risk) => (
            <article className={toneClass(risk.tone)} key={risk.title}>
              <strong>{risk.title}</strong>
              <p>{risk.detail}</p>
            </article>
          ))}
        </section>
      )}

      <div className="studio-ai-insight-grid">
        <section
          className={`studio-ai-insight-panel ${toneClass(dashboard.peak.tone)}`}
        >
          <div className="studio-ai-section-title">
            <BarChart3 aria-hidden="true" />
            <div>
              <span>{t("studio.ai.peakPoint")}</span>
              <strong>{t("studio.ai.likelyCause")}</strong>
            </div>
          </div>
          <p>{dashboard.peak.summary}</p>
          <div className="studio-ai-evidence-list">
            {dashboard.peak.evidence.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
          <div className="studio-ai-confidence">
            <small>{t("studio.ai.confidence")}</small>
            <strong>{dashboard.peak.confidence}</strong>
          </div>
        </section>

        <section
          className={`studio-ai-insight-panel ${toneClass(dashboard.chat.tone)}`}
        >
          <div className="studio-ai-section-title">
            <MessageCircle aria-hidden="true" />
            <div>
              <span>{t("studio.ai.chatQuality")}</span>
              <strong>{t("studio.ai.engagementMood")}</strong>
            </div>
          </div>
          <p>{dashboard.chat.summary}</p>
          <div className="studio-ai-chat-split">
            <span>
              <small>{t("studio.ai.density")}</small>
              <strong>{dashboard.chat.intensity}</strong>
            </span>
            <span>
              <small>{t("studio.ai.mood")}</small>
              <strong>{dashboard.chat.mood}</strong>
            </span>
          </div>
          <div className="studio-ai-evidence-list">
            {dashboard.chat.evidence.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </section>
      </div>

      <section className="studio-ai-actions">
        <div className="studio-ai-section-title">
          <CheckCircle2 aria-hidden="true" />
          <div>
            <span>{t("studio.ai.actionPlan")}</span>
            <strong>{t("studio.ai.nextTactics")}</strong>
          </div>
        </div>
        <div className="studio-ai-action-grid">
          {dashboard.actions.map((action, index) => (
            <article className="studio-ai-action-card" key={`${action.title}-${index}`}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <h3>{action.title}</h3>
              <dl>
                <div>
                  <dt>{t("studio.ai.when")}</dt>
                  <dd>{action.when}</dd>
                </div>
                <div>
                  <dt>{t("studio.ai.expectedImpact")}</dt>
                  <dd>{action.impact}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
