"use client";

import {
  BadgeCheck,
  Ban,
  ChevronLeft,
  ChevronRight,
  Flag,
  Mail,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { type UserProfile, type UserRole } from "../../context/AuthContext";
import { getBadgeName, systemBadges, type BadgeId } from "../../lib/badge/badges";
import { getBadgeToneClass, getUserBadges } from "../../util/admin/adminUserUtils";
import {
  DIRECTORY_USERS_PER_PAGE,
  REPORTS_PER_PAGE,
  USERS_PER_PAGE,
} from "../../util/admin/constants";
import type { AdminBadge, AdminReport } from "../../util/admin/types";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type AdminUserSectionsModel = Record<string, any> & {
  badgeOptions: AdminBadge[];
  customBadges: AdminBadge[];
  filteredReports: AdminReport[];
  filteredUsers: UserProfile[];
  setDirectoryPage: StateSetter<number>;
  setReportPage: StateSetter<number>;
  setUserPage: StateSetter<number>;
  visibleDirectoryUsers: UserProfile[];
  visibleReports: AdminReport[];
  visibleUsers: UserProfile[];
};

export function AdminUserSections({ model }: { model: AdminUserSectionsModel }) {
  const {
    actingUserId,
    activeTab,
    badgeOptions,
    banReportedUser,
    canGrantAdmin,
    customBadges,
    deleteUserAccount,
    directoryPage,
    directoryPageCount,
    directorySearch,
    dismissReport,
    filteredDirectoryUsers,
    filteredReports,
    filteredUsers,
    isUserDirectoryOpen,
    pageCount,
    profile,
    removeUserBadge,
    reportPage,
    reportPageCount,
    reportSearch,
    setDirectoryPage,
    setDirectorySearch,
    setIsUserDirectoryOpen,
    setReportPage,
    setReportSearch,
    setUserBadge,
    setUserPage,
    setUserRole,
    setUserSearch,
    updateUser,
    userPage,
    userSearch,
    visibleDirectoryUsers,
    visibleReports,
    visibleUsers,
  } = model;
  return (
    <>
      {profile?.isAdmin && activeTab === "approvals" && (
        <section className="admin-section">
          <div className="admin-section-head">
            <div>
              <h2>Kullanıcı onaylari</h2>
              <p>
                {filteredUsers.length} kullanici
                {userSearch ? " bulundu" : " listeleniyor"}
              </p>
            </div>
            <label className="admin-search">
              <Search aria-hidden="true" />
              <input
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
                placeholder="Kullanıcı ara"
              />
            </label>
          </div>
          <div className="admin-list">
            {visibleUsers.map((item) => (
              <article className="admin-row admin-user-row" key={item.uid}>
                <div className="admin-user-info">
                  <strong>{item.displayName || item.email}</strong>
                  <p>
                    <span>{item.email || "Email yok"}</span>
                    <span>{item.verificationStatus}</span>
                    {item.requestedBadge && (
                      <span>
                        İstenen:{" "}
                        {item.requestedBadgeName ||
                          getBadgeName(item.requestedBadge, customBadges)}
                      </span>
                    )}
                    {getUserBadges(item).map((badge) => (
                      <span key={badge}>{getBadgeName(badge, customBadges)}</span>
                    ))}
                  </p>
                </div>
                <div className="admin-actions">
                  <select
                    className="admin-select"
                    value={item.role ?? (item.isAdmin ? "admin" : "user")}
                    disabled={actingUserId === item.uid}
                    onChange={(event) =>
                      setUserRole(item.uid, event.target.value as UserRole)
                    }
                  >
                    <option value="user">Kullanıcı</option>
                    <option value="influencer">Influencer</option>
                    <option value="moderator">Moderatör</option>
                    <option value="admin" disabled={!canGrantAdmin}>
                      Admin
                    </option>
                  </select>
                  <select
                    className="admin-select"
                    value=""
                    disabled={actingUserId === item.uid}
                    onChange={(event) => {
                      const badge = event.target.value as BadgeId | "";
                      if (badge) void setUserBadge(item.uid, badge);
                    }}
                  >
                    <option value="">Rozet ekle</option>
                    {systemBadges
                      .filter((badge) => badge.id !== "admin")
                      .map((badge) => (
                        <option key={badge.id} value={badge.id}>
                          {badge.name}
                        </option>
                      ))}
                    {badgeOptions.map((badge) => (
                      <option key={badge.id} value={badge.id}>
                        {badge.name}
                      </option>
                    ))}
                  </select>
                  <div className="admin-assigned-badges">
                    {getUserBadges(item).map((badge) => (
                      <button
                        type="button"
                        key={badge}
                        disabled={actingUserId === item.uid}
                        onClick={() => removeUserBadge(item.uid, badge)}
                      >
                        <span
                          className={`badge-chip badge-${getBadgeToneClass(badge, customBadges)}`}
                        >
                          <BadgeCheck aria-hidden="true" />
                        </span>
                        {getBadgeName(badge, customBadges)}
                        <X aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={actingUserId === item.uid}
                    onClick={() =>
                      updateUser(item.uid, {
                        isVerifiedAlevi: true,
                        verificationStatus: "approved",
                        isBanned: false,
                        badge: item.requestedBadge || item.badge || "alevi",
                        badges: Array.from(
                          new Set([
                            ...(item.badges ?? []),
                            item.requestedBadge || item.badge || "alevi",
                          ]),
                        ),
                      })
                    }
                  >
                    <BadgeCheck aria-hidden="true" />
                    Onayla
                  </button>
                  <button
                    type="button"
                    disabled={actingUserId === item.uid}
                    onClick={() =>
                      updateUser(item.uid, {
                        isVerifiedAlevi: false,
                        verificationStatus: "rejected",
                      })
                    }
                  >
                    Reddet
                  </button>
                  <button
                    className="danger-action"
                    type="button"
                    disabled={actingUserId === item.uid}
                    onClick={() =>
                      updateUser(item.uid, {
                        isVerifiedAlevi: false,
                        verificationStatus: "rejected",
                        isBanned: true,
                      })
                    }
                  >
                    <Ban aria-hidden="true" />
                    Banla
                  </button>
                  <button
                    className="danger-action"
                    type="button"
                    disabled={actingUserId === item.uid || item.uid === profile?.uid}
                    onClick={() => void deleteUserAccount(item)}
                  >
                    <Trash2 aria-hidden="true" />
                    Hesabı sil
                  </button>
                </div>
              </article>
            ))}
            {filteredUsers.length === 0 && (
              <p className="feed-warning">
                {userSearch
                  ? "Aramana uygun kullanici bulunamadi."
                  : "Henuz kullanici başvurusu yok."}
              </p>
            )}
          </div>
          {filteredUsers.length > USERS_PER_PAGE && (
            <div className="admin-pagination">
              <button
                type="button"
                disabled={userPage === 1}
                onClick={() => setUserPage((current) => Math.max(1, current - 1))}
                aria-label="Onceki sayfa"
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <span>
                {userPage} / {pageCount}
              </span>
              <button
                type="button"
                disabled={userPage === pageCount}
                onClick={() =>
                  setUserPage((current) => Math.min(pageCount, current + 1))
                }
                aria-label="Sonraki sayfa"
              >
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      )}

      {activeTab === "reports" && (
        <section className="admin-section">
          <div className="admin-section-head">
            <div>
              <h2>Şikayetler</h2>
              <p>
                {filteredReports.length} kayıt
                {reportSearch ? " bulundu" : " listeleniyor"}
              </p>
            </div>
            <label className="admin-search">
              <Search aria-hidden="true" />
              <input
                value={reportSearch}
                onChange={(event) => setReportSearch(event.target.value)}
                placeholder="Şikayet ara"
              />
            </label>
          </div>
          <div className="admin-list">
            {visibleReports.map((report) => (
              <article className="admin-row report-row" key={report.id}>
                <div>
                  <strong>
                    <Flag aria-hidden="true" />
                    {report.type === "feed" ? "Feed şikayeti" : "Eşleşme şikayeti"}
                  </strong>
                  <p>
                    Sikayet eden: {report.reporterName} · IP: {report.reporterIp}
                  </p>
                  <p>
                    Sikayet edilen: {report.reportedName || "Bilinmiyor"}{" "}
                    {report.reportedUserId ? `(${report.reportedUserId})` : ""}
                  </p>
                  {report.targetText && <p>{report.targetText}</p>}
                  <p>{report.reason}</p>
                </div>
                <div className="admin-actions">
                  <button
                    className="report-dismiss-action"
                    type="button"
                    onClick={() => void dismissReport(report)}
                    disabled={actingUserId === report.id}
                  >
                    <Trash2 aria-hidden="true" />
                    Geçersiz şikayet
                  </button>
                  <button
                    className="danger-action"
                    type="button"
                    onClick={() => banReportedUser(report)}
                    disabled={!profile?.isAdmin || !report.reportedUserId}
                    title={
                      profile?.isAdmin
                        ? undefined
                        : "Ban action requires admin permission."
                    }
                  >
                    <Ban aria-hidden="true" />
                    Kullanıcıyı banla
                  </button>
                </div>
              </article>
            ))}
            {filteredReports.length === 0 && (
              <p className="feed-warning">
                {reportSearch ? "Aramana uygun şikayet yok." : "Henuz şikayet yok."}
              </p>
            )}
          </div>
          {filteredReports.length > REPORTS_PER_PAGE && (
            <div className="admin-pagination">
              <button
                type="button"
                disabled={reportPage === 1}
                onClick={() => setReportPage((current) => Math.max(1, current - 1))}
                aria-label="Önceki sayfa"
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <span>
                {reportPage} / {reportPageCount}
              </span>
              <button
                type="button"
                disabled={reportPage === reportPageCount}
                onClick={() =>
                  setReportPage((current) => Math.min(reportPageCount, current + 1))
                }
                aria-label="Sonraki sayfa"
              >
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      )}

      {isUserDirectoryOpen && (
        <div
          className="report-modal-backdrop"
          onClick={() => setIsUserDirectoryOpen(false)}
        >
          <section
            className="report-modal admin-user-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="report-modal-head">
              <div>
                <p className="eyebrow">Kullanıcı rehberi</p>
                <h2>Profil ara ve ulaş</h2>
              </div>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setIsUserDirectoryOpen(false)}
              >
                <X aria-hidden="true" />
              </button>
            </div>
            <label className="admin-search admin-modal-search">
              <Search aria-hidden="true" />
              <input
                value={directorySearch}
                onChange={(event) => setDirectorySearch(event.target.value)}
                placeholder="İsim, email, uid veya rozet ara"
                autoFocus
              />
            </label>
            <div className="admin-list admin-directory-list">
              {visibleDirectoryUsers.map((item) => (
                <article className="admin-row admin-user-row" key={item.uid}>
                  <div className="admin-user-info">
                    <strong>{item.displayName || item.email || item.uid}</strong>
                    <p>
                      <span>{item.email || "Email yok"}</span>
                      <span>{item.uid}</span>
                      <span>{item.verificationStatus}</span>
                      <span>{item.role ?? "user"}</span>
                    </p>
                  </div>
                  <div className="admin-actions">
                    <select
                      className="admin-select"
                      value={item.role ?? (item.isAdmin ? "admin" : "user")}
                      disabled={actingUserId === item.uid}
                      onChange={(event) =>
                        setUserRole(item.uid, event.target.value as UserRole)
                      }
                    >
                      <option value="user">Kullanıcı</option>
                      <option value="influencer">Influencer</option>
                      <option value="moderator">Moderator</option>
                      <option value="admin" disabled={!canGrantAdmin}>
                        Admin
                      </option>
                    </select>
                    <select
                      className="admin-select"
                      value=""
                      disabled={actingUserId === item.uid}
                      onChange={(event) => {
                        const badge = event.target.value as BadgeId | "";
                        if (badge) void setUserBadge(item.uid, badge);
                      }}
                    >
                      <option value="">Rozet ekle</option>
                      {systemBadges
                        .filter((badge) => badge.id !== "admin")
                        .map((badge) => (
                          <option key={badge.id} value={badge.id}>
                            {badge.name}
                          </option>
                        ))}
                      {badgeOptions.map((badge) => (
                        <option key={badge.id} value={badge.id}>
                          {badge.name}
                        </option>
                      ))}
                    </select>
                    <div className="admin-assigned-badges">
                      {getUserBadges(item).map((badge) => (
                        <button
                          type="button"
                          key={badge}
                          disabled={actingUserId === item.uid}
                          onClick={() => removeUserBadge(item.uid, badge)}
                        >
                          <span
                            className={`badge-chip badge-${getBadgeToneClass(badge, customBadges)}`}
                          >
                            <BadgeCheck aria-hidden="true" />
                          </span>
                          {getBadgeName(badge, customBadges)}
                          <X aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                    {item.email && (
                      <a className="admin-contact-link" href={`mailto:${item.email}`}>
                        <Mail aria-hidden="true" />
                        Mail
                      </a>
                    )}
                    <a className="admin-contact-link" href={`/users/${item.uid}`}>
                      Profil
                    </a>
                    <button
                      className="danger-action"
                      type="button"
                      disabled={actingUserId === item.uid || item.isBanned}
                      onClick={() =>
                        updateUser(item.uid, {
                          isVerifiedAlevi: false,
                          verificationStatus: "rejected",
                          isBanned: true,
                        })
                      }
                    >
                      <Ban aria-hidden="true" />
                      Banla
                    </button>
                    <button
                      className="danger-action"
                      type="button"
                      disabled={actingUserId === item.uid || item.uid === profile?.uid}
                      onClick={() => void deleteUserAccount(item)}
                    >
                      <Trash2 aria-hidden="true" />
                      Hesabı sil
                    </button>
                  </div>
                </article>
              ))}
              {filteredDirectoryUsers.length === 0 && (
                <p className="feed-warning">Aramana uygun kullanıcı yok.</p>
              )}
            </div>
            {filteredDirectoryUsers.length > DIRECTORY_USERS_PER_PAGE && (
              <div className="admin-pagination">
                <button
                  type="button"
                  disabled={directoryPage === 1}
                  onClick={() =>
                    setDirectoryPage((current) => Math.max(1, current - 1))
                  }
                  aria-label="Onceki sayfa"
                >
                  <ChevronLeft aria-hidden="true" />
                </button>
                <span>
                  {directoryPage} / {directoryPageCount}
                </span>
                <button
                  type="button"
                  disabled={directoryPage === directoryPageCount}
                  onClick={() =>
                    setDirectoryPage((current) =>
                      Math.min(directoryPageCount, current + 1),
                    )
                  }
                  aria-label="Sonraki sayfa"
                >
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
