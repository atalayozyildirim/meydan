import type { CSSProperties } from "react";
import {
  getCommunityColor,
  getCommunityInitials,
} from "../../util/communities/communityPresentation";
import type { Community } from "../../util/communities/types";

type CommunityAvatarProps = {
  community: Pick<Community, "id" | "name" | "avatarUrl">;
  className: string;
  style?: CSSProperties;
};

export function CommunityAvatar({ community, className, style }: CommunityAvatarProps) {
  return (
    <div
      className={className}
      style={{ backgroundColor: getCommunityColor(community.id), ...style }}
    >
      {community.avatarUrl ? (
        <img src={community.avatarUrl} alt={community.name} />
      ) : (
        getCommunityInitials(community.name)
      )}
    </div>
  );
}
