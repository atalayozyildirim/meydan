"use client";

import {
  Activity,
  BadgeCheck,
  ClipboardCheck,
  Flag,
  RefreshCw,
  Shield,
  ShoppingBag,
  Users,
} from "lucide-react";
import StudioLayout from "../../components/layout/StudioLayout";
import { type UserProfile } from "../../context/AuthContext";
import { systemBadges } from "../../lib/badge/badges";
import type {
  AdminBadge,
  AdminReport,
  AdminStoreSettings,
  FireLogItem,
  IdentityRequest,
  SecurityData,
  VerificationAttempt,
} from "../../util/admin/types";
import { AdminCommerceSections } from "./AdminCommerceSections";
import { AdminModerationSections } from "./AdminModerationSections";
import { AdminUserSections } from "./AdminUserSections";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type AdminPageViewModel = Record<string, any> & {
  auditLogs: FireLogItem[];
  badgeOptions: AdminBadge[];
  customBadges: AdminBadge[];
  filteredReports: AdminReport[];
  filteredUsers: UserProfile[];
  fireLogs: FireLogItem[];
  identityRequests: IdentityRequest[];
  securityData: SecurityData;
  setDirectoryPage: StateSetter<number>;
  setReportPage: StateSetter<number>;
  setUserPage: StateSetter<number>;
  storeSettings: AdminStoreSettings;
  verificationAttempts: VerificationAttempt[];
  visibleDirectoryUsers: UserProfile[];
  visibleReports: AdminReport[];
  visibleUsers: UserProfile[];
  withdrawalLogs: FireLogItem[];
};

export function AdminPageView({ model }: { model: AdminPageViewModel }) {
  const {
    actionStatus,
    activeTab,
    applicationBadgeIds,
    approvalUsers,
    badgeOptions,
    error,
    feedLoveNote,
    isSavingAppConfig,
    identityRequests,
    loadAdminData,
    loading,
    openUserDirectory,
    profile,
    reports,
    setActiveTab,
    setApplicationBadgeIds,
    setFeedLoveNote,
    saveAppConfig,
    storeSettings,
    users,
  } = model;
  const applicationBadgeOptions = [
    ...systemBadges.filter((badge) => badge.id !== "admin"),
    ...badgeOptions.filter((badge) => badge.id !== "admin"),
  ];
  return (
    <StudioLayout>
      <section className="studio-page admin-page admin-studio-page">
        <div className="feed-title creator-studio-title studio-page-head admin-studio-head">
          <div className="studio-page-head-main">
            <p className="eyebrow">Yonetim</p>
            <h1>Admin Panel</h1>
            <p className="studio-connection-detail">
              Onay, güvenlik, mağaza ve moderasyon akışlarını tek ekrandan yönet.
            </p>
          </div>
          <button
            className="feed-refresh-icon"
            type="button"
            disabled={loading}
            onClick={loadAdminData}
            aria-label="Yenile"
          >
            <RefreshCw aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div className="admin-inline-alert" role="status">
            <Shield aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        {actionStatus && <p className="admin-status">{actionStatus}</p>}

        <div className="admin-overview studio-kpi-grid studio-kpi-grid-spacious">
          <article>
            <span>Onay kuyruğu</span>
            <strong>{approvalUsers.length}</strong>
          </article>
          <article>
            <span>Şikayet</span>
            <strong>{reports.length}</strong>
          </article>
          {profile?.isAdmin && (
            <article>
              <span>Creator onayi</span>
              <strong>{identityRequests.length}</strong>
            </article>
          )}
          {profile?.isAdmin && (
            <article>
              <span>Kullanıcı rehberi</span>
              <strong>{users.length}</strong>
            </article>
          )}
          {profile?.isAdmin && (
            <article>
              <span>Mağaza paketi</span>
              <strong>{storeSettings.tokenPackages.length}</strong>
            </article>
          )}
        </div>

        <div
          className="admin-tabs studio-tabs-bar"
          role="tablist"
          aria-label="Admin bolumleri"
        >
          {profile?.isAdmin && (
            <button
              className={`studio-tab-btn ${activeTab === "approvals" ? "active" : ""}`}
              type="button"
              onClick={() => setActiveTab("approvals")}
            >
              <BadgeCheck aria-hidden="true" />
              Onay
            </button>
          )}
          <button
            className={`studio-tab-btn ${activeTab === "reports" ? "active" : ""}`}
            type="button"
            onClick={() => setActiveTab("reports")}
          >
            <Flag aria-hidden="true" />
            Şikayet
          </button>
          {profile?.isAdmin && (
            <>
              <button
                className={`studio-tab-btn ${activeTab === "identity" ? "active" : ""}`}
                type="button"
                onClick={() => setActiveTab("identity")}
              >
                <ClipboardCheck aria-hidden="true" />
                Creator
              </button>
              <button
                className={`studio-tab-btn ${activeTab === "store" ? "active" : ""}`}
                type="button"
                onClick={() => setActiveTab("store")}
              >
                <ShoppingBag aria-hidden="true" />
                Mağaza
              </button>
              <button
                className={`studio-tab-btn ${activeTab === "logs" ? "active" : ""}`}
                type="button"
                onClick={() => setActiveTab("logs")}
              >
                <Activity aria-hidden="true" />
                Log
              </button>
              <button
                className={`studio-tab-btn ${activeTab === "security" ? "active" : ""}`}
                type="button"
                onClick={() => setActiveTab("security")}
              >
                <Shield aria-hidden="true" />
                Güvenlik
              </button>
              <button
                className={`studio-tab-btn ${activeTab === "test" ? "active" : ""}`}
                type="button"
                onClick={() => setActiveTab("test")}
              >
                <Activity aria-hidden="true" />
                Test
              </button>
              <button
                className={`studio-tab-btn ${activeTab === "badges" ? "active" : ""}`}
                type="button"
                onClick={() => setActiveTab("badges")}
              >
                <Shield aria-hidden="true" />
                Rozet
              </button>
              <button
                className="studio-tab-btn"
                type="button"
                onClick={() => void openUserDirectory()}
              >
                <Users aria-hidden="true" />
                Kullanıcı ara
              </button>
            </>
          )}
        </div>

        {profile?.isAdmin && (
          <section className="admin-section admin-app-config">
            <div className="admin-section-head">
              <div>
                <h2>Feed mesajı</h2>
                <p>Anasayfadaki kısa mesajı buradan güncelle.</p>
              </div>
              <button
                className="post-button"
                type="button"
                disabled={isSavingAppConfig}
                onClick={() => void saveAppConfig()}
              >
                {isSavingAppConfig ? "Kaydediliyor..." : "Kaydet"}
              </button>
            </div>
            <label className="admin-search admin-wide-input">
              <span>Mesaj</span>
              <input
                value={feedLoveNote}
                onChange={(event) => setFeedLoveNote(event.target.value)}
                maxLength={180}
                placeholder="Feed ana sayfa mesajı"
              />
            </label>
            <div className="admin-config-badge-picker">
              <div>
                <span>Başvuru rozetleri</span>
                <p>Kullanıcı test sonunda sadece seçili rozetleri görür.</p>
              </div>
              <div className="admin-config-badge-grid">
                {applicationBadgeOptions.map((badge) => {
                  const checked = applicationBadgeIds.includes(badge.id);
                  return (
                    <label
                      className={`badge-label-chip badge-${badge.tone} ${checked ? "selected" : ""}`}
                      key={badge.id}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) =>
                          setApplicationBadgeIds((current: string[]) => {
                            if (event.target.checked) {
                              return Array.from(new Set([...current, badge.id]));
                            }
                            const next = current.filter((item) => item !== badge.id);
                            return next.length ? next : ["alevi"];
                          })
                        }
                      />
                      <span>{badge.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <AdminModerationSections model={model} />
        <AdminCommerceSections model={model} />
        <AdminUserSections model={model} />
      </section>
    </StudioLayout>
  );
}
