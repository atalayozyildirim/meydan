"use client";

import { Award, Globe, ShieldAlert, Users } from "lucide-react";
import Link from "next/link";
import { CommunityAvatar } from "../../components/community/CommunityAvatar";
import { CommunityRules } from "../../components/community/CommunityRules";
import type { Community, FeedPost } from "../../util/communities/types";

type CommunitiesSidebarModel = Record<string, any> & {
  activeCommunity: Community | null | undefined;
  communities: Community[];
  filteredDiscovery: Community[];
  filteredJoined: Community[];
  joinedCommunities: Community[];
  popularRecommendations: Community[];
  posts: FeedPost[];
};

export function CommunitiesSidebar({ model }: { model: CommunitiesSidebarModel }) {
  const {
    activeCommunity,
    activeCommunityId,
    handleJoin,
    handleSelectCommunity,
    joiningId,
    popularRecommendations,
  } = model;
  return (
    <div className="community-sidebar-col">
      {activeCommunityId === "discover" ? (
        /* Sidebar for Dashboard View */
        <>
          {/* Create Community widget */}
          <div className="community-widget-card">
            <h3 className="community-widget-title">
              <Award size={18} style={{ color: "#ffb347" }} />
              Kendi Topluluğunu Kur
            </h3>
            <p className="community-widget-desc">
              Yayınlarını ve paylaşımlarını takipçilerinle bir araya getirecek sana özel
              bir alan oluştur.
            </p>
            <Link href="/broadcaster" className="community-widget-btn">
              Hemen Topluluk Kur
            </Link>
          </div>

          {/* Popular recommendations */}
          <div className="community-widget-card">
            <h3 className="community-widget-title">
              <Globe size={18} style={{ color: "#4ad6c4" }} />
              Popüler Topluluklar
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {popularRecommendations.length > 0 ? (
                popularRecommendations.map((c) => {
                  if (!c) return null;
                  return (
                    <div
                      key={c.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                        cursor: "pointer",
                      }}
                      onClick={() => handleSelectCommunity(c.id)}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          minWidth: 0,
                        }}
                      >
                        <CommunityAvatar
                          community={c}
                          className="community-mini-avatar"
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="community-sidebar-rec-name">
                            <span>{c.name}</span>
                            {c.boosted && (
                              <span className="community-boost-chip">Boost</span>
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: "0.75rem",
                              color: "rgba(255, 255, 255, 0.45)",
                            }}
                          >
                            {c.memberCount} üye
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleJoin(c.id, e)}
                        disabled={joiningId === c.id}
                        style={{
                          background: "rgba(255, 255, 255, 0.08)",
                          border: "1px solid rgba(255, 255, 255, 0.12)",
                          borderRadius: "99px",
                          color: "#fff",
                          fontSize: "0.74rem",
                          fontWeight: "800",
                          padding: "4px 12px",
                          cursor: "pointer",
                          transition: "all 0.2s ease",
                        }}
                      >
                        +
                      </button>
                    </div>
                  );
                })
              ) : (
                <p
                  style={{
                    fontSize: "0.8rem",
                    color: "rgba(255, 255, 255, 0.45)",
                    margin: 0,
                  }}
                >
                  Önerilecek yeni topluluk bulunamadı.
                </p>
              )}
            </div>
          </div>
        </>
      ) : activeCommunity ? (
        /* Sidebar for Single Community View */
        <>
          {/* About widget */}
          <div className="community-widget-card">
            <h3 className="community-widget-title">
              <Users size={18} style={{ color: "#ffb347" }} />
              Topluluk Hakkında
            </h3>
            <p className="community-widget-desc">
              {activeCommunity.description || "Bu topluluğun henüz bir açıklaması yok."}
            </p>
            <div className="community-widget-row">
              <span>Topluluk Sahibi</span>
              <strong>@{activeCommunity.creatorName || "Meydan"}</strong>
            </div>
            <div className="community-widget-row">
              <span>Üyeler</span>
              <strong>{activeCommunity.memberCount} Üye</strong>
            </div>
            <div className="community-widget-row">
              <span>Kuruluş Tarihi</span>
              <strong>
                {activeCommunity.createdAt
                  ? new Date(activeCommunity.createdAt).toLocaleDateString("tr-TR")
                  : ""}
              </strong>
            </div>
          </div>

          {/* Rules widget */}
          <div className="community-widget-card">
            <h3 className="community-widget-title">
              <ShieldAlert size={18} style={{ color: "#ff5f8f" }} />
              Topluluk Kuralları
            </h3>
            <CommunityRules />
          </div>
        </>
      ) : null}
    </div>
  );
}
