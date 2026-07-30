"use client";

import { Flag, X } from "lucide-react";
import SocialLayout from "../../components/layout/SocialLayout";
import { FireSupportModal } from "../../components/feed/FireSupportModal";
import { CommunitiesSidebar } from "./CommunitiesSidebar";
import { CommunityDetailView } from "./CommunityDetailView";
import { CommunityDiscoveryView } from "./CommunityDiscoveryView";
import type { CommunitiesPageContentViewModel } from "./communityViewTypes";

export function CommunitiesPageContentView({
  model,
}: {
  model: CommunitiesPageContentViewModel;
}) {
  const { activeCommunity, activeCommunityId } = model;

  return (
    <SocialLayout showRail={false}>
      <div className="community-layout">
        <div className="community-feed-col">
          {activeCommunityId === "discover" ? (
            <CommunityDiscoveryView model={model} />
          ) : activeCommunity ? (
            <CommunityDetailView model={model} />
          ) : (
            <div className="feed-loading" style={{ padding: "40px 0" }}>
              <div className="spinner" />
              <p>Topluluk detayları yükleniyor...</p>
            </div>
          )}
        </div>

        <CommunitiesSidebar model={model} />
      </div>
      <CommunityOverlays model={model} />
    </SocialLayout>
  );
}

function CommunityOverlays({ model }: { model: CommunitiesPageContentViewModel }) {
  const {
    handleReportPost,
    handleSupportPost,
    reportReason,
    reportTarget,
    setReportReason,
    setReportTarget,
    setSupportAmount,
    setSupportTarget,
    supportAmount,
    supportPresets,
    supportTarget,
    user,
  } = model;

  return (
    <>
      {supportTarget && (
        <FireSupportModal
          amount={supportAmount}
          canSubmit={supportTarget.authorId !== user?.uid}
          error={
            supportTarget.authorId === user?.uid
              ? "Kendi paylaşımına Fire gönderemezsin."
              : ""
          }
          onAmountChange={setSupportAmount}
          onClose={() => setSupportTarget(null)}
          onSubmit={() => void handleSupportPost()}
          presets={supportPresets}
          targetName={supportTarget.authorName}
        />
      )}
      {reportTarget && (
        <div className="report-modal-backdrop" onClick={() => setReportTarget(null)}>
          <form
            className="report-modal"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              void handleReportPost();
            }}
          >
            <div className="report-modal-head">
              <div>
                <p className="eyebrow">Şikayet</p>
                <h2>Bu paylaşımı bildir</h2>
              </div>
              <button type="button" onClick={() => setReportTarget(null)}>
                <X aria-hidden="true" />
              </button>
            </div>
            <textarea
              value={reportReason}
              onChange={(event) => setReportReason(event.target.value)}
              maxLength={500}
              placeholder="Aciklama yaz"
            />
            <button
              className="post-button"
              type="submit"
              disabled={reportReason.trim().length < 6}
            >
              <Flag aria-hidden="true" />
              Sikayeti gonder
            </button>
          </form>
        </div>
      )}
    </>
  );
}
