"use client";

import { CheckCircle2, ExternalLink, EyeOff, Link2, Pin, Trash2 } from "lucide-react";
import Link from "next/link";
import { useI18n } from "../../context/I18nContext";
import type { LiveLinkItem } from "../../util/studio/dashboardTypes";
import { formatCount, formatDate, getHost } from "../../util/studio/dashboardUtils";

type StudioLinkList = {
  items: LiveLinkItem[];
  total: number;
  hidden: number;
};

type StudioLinksPanelViewModel = Record<string, any> & {
  visibleLinks: StudioLinkList;
};

export function StudioLinksPanelView({ model }: { model: StudioLinksPanelViewModel }) {
  const { t } = useI18n();
  const {
    busyId,
    canReview,
    canUseCreatorTools,
    counts,
    deleteLink,
    isLoading,
    openLinksPopout,
    platform,
    reviewLink,
    tab,
    visibleLinks,
  } = model;
  return (
    <>
      {canUseCreatorTools && tab === "links" && (
        <div className="studio-tab-panel-inner studio-scroll-panel">
          <section className="creator-link-board studio-panel-section">
            <div className="creator-band-head">
              <div>
                <p className="eyebrow">{t("studio.links.eyebrow")}</p>
                <h2>{t("studio.links.title", { platform: platform.label })}</h2>
              </div>
              <div className="studio-link-head-actions">
                <button
                  className="outline-pill"
                  type="button"
                  onClick={openLinksPopout}
                >
                  <ExternalLink aria-hidden="true" />
                  {t("studio.links.openWindow")}
                </button>
                <div className="kick-link-counters">
                  <span>{t("studio.links.approved", { count: counts.approved })}</span>
                  <span>{t("studio.links.pending", { count: counts.pending })}</span>
                  <span>{t("studio.links.hidden", { count: counts.hidden })}</span>
                </div>
              </div>
            </div>
            <div className="kick-link-grid">
              {visibleLinks.items.map((item) => {
                const host = item.domain || getHost(item.url);
                const title = item.title || item.url.replace(/^https?:\/\//, "");
                return (
                  <article className="kick-link-card" key={item.id}>
                    <div className="kick-link-review">
                      <div className="kick-link-card-head">
                        <span
                          className={`kick-link-status status-${item.status ?? "approved"}`}
                        >
                          {item.status === "pending"
                            ? t("studio.links.statusPending")
                            : item.status === "hidden"
                              ? t("studio.links.statusHidden")
                              : t("studio.links.statusApproved")}
                        </span>
                        {item.pinned && (
                          <span className="kick-link-pin">
                            {t("studio.links.pinned")}
                          </span>
                        )}
                      </div>
                      <div className="kick-link-copy">
                        <p className="eyebrow">{host}</p>
                        <h3>{title}</h3>
                        <p className="copy">
                          {item.message || t("studio.links.defaultMessage")}
                        </p>
                      </div>
                      <div className="kick-link-meta">
                        <span>{item.viewerName || "Viewer"}</span>
                        <span>{formatDate(item.createdAt)}</span>
                      </div>
                      <div className="kick-link-actions">
                        <Link
                          className="post-button"
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink aria-hidden="true" /> {t("studio.links.open")}
                        </Link>
                        {canReview && (
                          <>
                            <button
                              className="outline-pill"
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => reviewLink(item, { status: "approved" })}
                            >
                              <CheckCircle2 aria-hidden="true" />{" "}
                              {t("studio.links.approve")}
                            </button>
                            <button
                              className="outline-pill"
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => reviewLink(item, { status: "hidden" })}
                            >
                              <EyeOff aria-hidden="true" /> {t("studio.links.hide")}
                            </button>
                            <button
                              className="outline-pill"
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() =>
                                reviewLink(item, {
                                  pinned: !item.pinned,
                                })
                              }
                            >
                              <Pin aria-hidden="true" />{" "}
                              {item.pinned
                                ? t("studio.links.unpin")
                                : t("studio.links.pin")}
                            </button>
                            <button
                              className="outline-pill danger"
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => deleteLink(item)}
                            >
                              <Trash2 aria-hidden="true" /> {t("studio.links.delete")}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <Link
                      className="kick-link-preview"
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <div className="kick-link-preview-media">
                        <Link2 aria-hidden="true" />
                        <span>{host.slice(0, 2).toLocaleUpperCase("tr-TR")}</span>
                      </div>
                      <div className="kick-link-preview-body">
                        <span>{host}</span>
                        <strong>{title}</strong>
                        <p>{item.url}</p>
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
            {visibleLinks.hidden > 0 && (
              <p className="studio-list-cap-note">
                {t("studio.links.capNote", {
                  shown: formatCount(visibleLinks.items.length),
                  total: formatCount(visibleLinks.total),
                })}
              </p>
            )}
            {!isLoading && visibleLinks.total === 0 && (
              <article className="kick-link-empty">
                <Link2 aria-hidden="true" />
                <h2>{t("studio.links.emptyTitle")}</h2>
                <p>{t("studio.links.emptyCopy")}</p>
              </article>
            )}
          </section>
        </div>
      )}
    </>
  );
}
