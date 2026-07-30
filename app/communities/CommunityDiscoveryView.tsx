"use client";

import { Search, Users } from "lucide-react";
import { CommunityCard } from "../../components/community/CommunityCard";
import type { CommunitiesPageContentViewModel } from "./communityViewTypes";

export function CommunityDiscoveryView({
  model,
}: {
  model: CommunitiesPageContentViewModel;
}) {
  const {
    activeTab,
    filteredDiscovery,
    filteredJoined,
    handleJoin,
    handleSelectCommunity,
    joinedCommunities,
    joiningId,
    loading,
    searchQuery,
    setActiveTab,
    setSearchQuery,
    user,
  } = model;

  const communities = activeTab === "discover" ? filteredDiscovery : filteredJoined;
  const emptyTitle =
    activeTab === "discover" ? "Topluluk Bulunamadı" : "Topluluğunuz Bulunmuyor";
  const emptyCopy =
    activeTab === "discover"
      ? "Aramanızla eşleşen hiçbir topluluk bulunmuyor."
      : "Henüz katıldığınız bir topluluk yok. Keşfet sekmesinden yeni topluluklara katılabilirsiniz!";

  return (
    <>
      <header className="community-header">
        <div className="community-header-title">
          <h2>Topluluklar</h2>
          <span>Meydan'daki en aktif yayıncı toplulukları</span>
        </div>
      </header>

      <div className="community-tabs">
        <button
          type="button"
          className={`community-tab-btn ${activeTab === "discover" ? "active" : ""}`}
          onClick={() => setActiveTab("discover")}
        >
          Keşfet
        </button>
        <button
          type="button"
          className={`community-tab-btn ${activeTab === "my" ? "active" : ""}`}
          onClick={() => setActiveTab("my")}
        >
          Topluluklarım ({joinedCommunities.length})
        </button>
      </div>

      <div className="community-search-row">
        <div className="community-search-wrap">
          <Search size={16} className="community-search-icon" />
          <input
            type="text"
            placeholder="Topluluk ara..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="community-search-input"
          />
        </div>
      </div>

      {loading ? (
        <div className="feed-loading" style={{ padding: "40px 0" }}>
          <div className="spinner" />
          <p>Yükleniyor...</p>
        </div>
      ) : communities.length > 0 ? (
        <div className="community-discover-list">
          {communities.map((community) => (
            <CommunityCard
              key={community.id}
              community={community}
              isJoined={
                activeTab === "my" ||
                community.joined ||
                community.creatorId === user?.uid
              }
              joining={joiningId === community.id}
              highlightBoosted={activeTab === "discover"}
              onOpen={handleSelectCommunity}
              onJoin={handleJoin}
            />
          ))}
        </div>
      ) : (
        <div className="feed-empty-state" style={{ padding: "64px 20px" }}>
          <Users size={40} className="empty-icon" />
          <h3>{emptyTitle}</h3>
          <p>{emptyCopy}</p>
        </div>
      )}
    </>
  );
}
