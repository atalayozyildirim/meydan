"use client";

import { BarChart3 } from "lucide-react";
import { useI18n } from "../../context/I18nContext";
import type { StudioOverviewTab } from "../../util/studio/dashboardTypes";
import { StudioAiAnalysisDashboard } from "./StudioAiAnalysisDashboard";
import StudioStreamCharts from "./StudioStreamCharts";

type StudioOverviewPanelViewModel = Record<string, any> & {
  OVERVIEW_TABS: Array<{
    id: StudioOverviewTab;
    label: string;
    icon: typeof BarChart3;
  }>;
};

export function StudioOverviewPanelView({
  model,
}: {
  model: StudioOverviewPanelViewModel;
}) {
  const { t } = useI18n();
  const {
    OVERVIEW_TABS,
    canUseFullStudio,
    creatorToolError,
    overviewTab,
    platform,
    platformCharts,
    setOverviewTab,
    strategyDashboard,
    strategyUpdatedAt,
    tab,
    webAi,
  } = model;
  return (
    <>
      {canUseFullStudio && tab === "overview" && (
        <div className="studio-tab-panel-inner studio-overview-tab">
          <div className="studio-overview-layout">
            <header className="studio-overview-command">
              <div>
                <p className="eyebrow">{t("studio.overview.center")}</p>
                <h2>
                  {t("studio.overview.performance", { platform: platform.label })}
                </h2>
              </div>
              <div
                className="studio-overview-switcher"
                role="tablist"
                aria-label={t("studio.overview.viewsAria")}
              >
                {OVERVIEW_TABS.map((item) => {
                  const Icon = item.icon;
                  const active = overviewTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`studio-overview-switch-btn${active ? " active" : ""}`}
                      style={
                        active
                          ? {
                              borderColor: platform.accent,
                              color: "#e7e9ea",
                            }
                          : undefined
                      }
                      onClick={() => setOverviewTab(item.id)}
                    >
                      <Icon aria-hidden="true" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </header>

            {overviewTab !== "ai" ? (
              <section className="studio-charts-section">
                {platformCharts ? (
                  <StudioStreamCharts
                    platform={platform}
                    charts={platformCharts}
                    embedded
                    view={overviewTab === "daily" ? "daily" : "chart"}
                  />
                ) : (
                  <p className="wallet-empty studio-loading-copy">
                    {creatorToolError || t("studio.overview.loadingAnalytics")}
                  </p>
                )}
              </section>
            ) : (
              <aside className="studio-ai-panel studio-overview-ai">
                <StudioAiAnalysisDashboard
                  dashboard={strategyDashboard}
                  webAi={webAi}
                  accent={platform.accent}
                  updatedAt={strategyUpdatedAt}
                  creatorId={model.targetCreatorId}
                  platformId={platform.id}
                  user={model.user}
                />
              </aside>
            )}
          </div>
        </div>
      )}
    </>
  );
}
