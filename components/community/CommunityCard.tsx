import type { MouseEvent } from "react";
import type { Community } from "../../util/communities/types";
import { CommunityAvatar } from "./CommunityAvatar";

type CommunityCardProps = {
  community: Community;
  isJoined: boolean;
  joining: boolean;
  highlightBoosted?: boolean;
  onOpen: (communityId: string) => void;
  onJoin: (communityId: string, event: MouseEvent<HTMLButtonElement>) => void;
};

export function CommunityCard({
  community,
  isJoined,
  joining,
  highlightBoosted = false,
  onOpen,
  onJoin,
}: CommunityCardProps) {
  return (
    <div
      className={`community-discover-card ${
        highlightBoosted && community.boosted ? "boosted" : ""
      }`}
      onClick={() => onOpen(community.id)}
    >
      <CommunityAvatar community={community} className="community-card-avatar" />
      <div className="community-card-content">
        <div className="community-card-header">
          <div>
            <div className="community-card-title-row">
              <h4 className="community-card-name">{community.name}</h4>
              {community.boosted && <span className="community-boost-chip">Boost</span>}
            </div>
            <span className="community-card-meta">
              {community.memberCount} members •{" "}
              {community.creatorName ? `@${community.creatorName}` : "Meydan"}
            </span>
          </div>
          {isJoined ? (
            <button
              type="button"
              className="community-card-btn joined"
              onClick={(event) => {
                event.stopPropagation();
                onOpen(community.id);
              }}
            >
              Open
            </button>
          ) : (
            <button
              type="button"
              className="community-card-btn"
              onClick={(event) => onJoin(community.id, event)}
              disabled={joining}
            >
              {joining ? "..." : "Join"}
            </button>
          )}
        </div>
        <p className="community-card-desc">
          {community.description || "This community does not have a description yet."}
        </p>
      </div>
    </div>
  );
}
