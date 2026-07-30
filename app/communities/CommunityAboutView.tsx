"use client";

import { CommunityRules } from "../../components/community/CommunityRules";
import type { CommunitiesPageContentViewModel } from "./communityViewTypes";

export function CommunityAboutView({
  model,
}: {
  model: CommunitiesPageContentViewModel;
}) {
  const { activeCommunity } = model;
  if (!activeCommunity) return null;

  return (
    <div className="community-about-panel">
      <div>
        <h3>Açıklama</h3>
        <p>
          {activeCommunity.description || "Bu topluluğun henüz bir açıklaması yok."}
        </p>
      </div>

      <div>
        <h3>Topluluk Kuralları</h3>
        <CommunityRules />
      </div>

      <div className="community-about-meta">
        <div>
          <span>Topluluk Sahibi</span>
          <strong>@{activeCommunity.creatorName || "Meydan"}</strong>
        </div>
        <div>
          <span>Oluşturulma Tarihi</span>
          <strong>
            {activeCommunity.createdAt
              ? new Date(activeCommunity.createdAt).toLocaleDateString("tr-TR")
              : ""}
          </strong>
        </div>
      </div>
    </div>
  );
}
