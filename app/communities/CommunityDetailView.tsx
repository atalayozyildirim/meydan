"use client";

import { ArrowLeft, ImagePlus, Trash2 } from "lucide-react";
import { CommunityAvatar } from "../../components/community/CommunityAvatar";
import { getCommunityColor } from "../../util/communities/communityPresentation";
import { CommunityAboutView } from "./CommunityAboutView";
import { CommunityTimelineView } from "./CommunityTimelineView";
import type { CommunitiesPageContentViewModel } from "./communityViewTypes";

export function CommunityDetailView({
  model,
}: {
  model: CommunitiesPageContentViewModel;
}) {
  const {
    activeCommunity,
    canManageActiveCommunity,
    communityDeleteBusy,
    communityPhotoBusy,
    communityPhotoError,
    communityPhotoInputRef,
    handleCommunityPhotoSelect,
    handleDeleteCommunity,
    handleJoin,
    handleSelectCommunity,
    joiningId,
    setSubTab,
    subTab,
    user,
  } = model;

  if (!activeCommunity) {
    return (
      <div className="feed-loading" style={{ padding: "40px 0" }}>
        <div className="spinner" />
        <p>Topluluk detayları yükleniyor...</p>
      </div>
    );
  }

  return (
    <>
      <header className="community-header">
        <button
          type="button"
          className="community-header-back"
          onClick={() => handleSelectCommunity("discover")}
          aria-label="Geri"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="community-header-title">
          <h2>{activeCommunity.name}</h2>
          <span>{activeCommunity.memberCount} üye</span>
        </div>
      </header>

      <div className="community-cover">
        <div
          className="community-cover-img"
          style={{ backgroundColor: getCommunityColor(activeCommunity.id) }}
        >
          {activeCommunity.avatarUrl && (
            <img src={activeCommunity.avatarUrl} alt={activeCommunity.name} />
          )}
        </div>
      </div>

      <div className="community-profile-info">
        <div className="community-profile-header">
          <CommunityAvatar
            community={activeCommunity}
            className="community-profile-avatar"
          />
          <div className="community-profile-actions">
            {activeCommunity.creatorId === user?.uid && (
              <>
                <input
                  ref={communityPhotoInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleCommunityPhotoSelect}
                />
                <button
                  type="button"
                  className="community-action-btn secondary"
                  disabled={communityPhotoBusy}
                  onClick={() => communityPhotoInputRef.current?.click()}
                >
                  <ImagePlus aria-hidden="true" />
                  {communityPhotoBusy ? "Yükleniyor..." : "Fotoğraf"}
                </button>
              </>
            )}
            {canManageActiveCommunity && (
              <button
                type="button"
                className="community-action-btn danger"
                disabled={communityDeleteBusy}
                onClick={handleDeleteCommunity}
              >
                <Trash2 aria-hidden="true" />
                {communityDeleteBusy ? "Siliniyor..." : "Sil"}
              </button>
            )}
            {activeCommunity.joined || activeCommunity.creatorId === user?.uid ? (
              <span className="community-action-btn joined">Katılındı</span>
            ) : (
              <button
                type="button"
                className="community-action-btn"
                onClick={(event) => handleJoin(activeCommunity.id, event)}
                disabled={joiningId === activeCommunity.id}
              >
                {joiningId === activeCommunity.id ? "..." : "Topluluğa Katıl"}
              </button>
            )}
          </div>
        </div>
        {communityPhotoError && (
          <p className="community-photo-error">{communityPhotoError}</p>
        )}

        <h1 className="community-profile-name">{activeCommunity.name}</h1>
        {activeCommunity.boosted && (
          <span className="community-profile-boosted">
            Topluluk sekmesinde öne çıkarılıyor
          </span>
        )}
        {activeCommunity.creatorName && (
          <span className="community-profile-creator">
            Topluluk Sahibi: @{activeCommunity.creatorName}
          </span>
        )}
        <p className="community-profile-desc">
          {activeCommunity.description || "Bu topluluğun henüz bir açıklaması yok."}
        </p>

        <div className="community-profile-stats">
          <span>
            <strong>{activeCommunity.memberCount}</strong> Üye
          </span>
          <span>
            <strong>3</strong> Kural
          </span>
        </div>
      </div>

      <div className="community-tabs">
        <button
          type="button"
          className={`community-tab-btn ${subTab === "timeline" ? "active" : ""}`}
          onClick={() => setSubTab("timeline")}
        >
          Zaman Tüneli
        </button>
        <button
          type="button"
          className={`community-tab-btn ${subTab === "about" ? "active" : ""}`}
          onClick={() => setSubTab("about")}
        >
          Hakkında
        </button>
      </div>

      {subTab === "timeline" ? (
        <CommunityTimelineView model={model} />
      ) : (
        <CommunityAboutView model={model} />
      )}
    </>
  );
}
