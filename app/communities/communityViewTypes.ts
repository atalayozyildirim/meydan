import type { Community, FeedPost } from "../../util/communities/types";

export type CommunitiesPageContentViewModel = Record<string, any> & {
  activeCommunity: Community | null | undefined;
  communities: Community[];
  filteredDiscovery: Community[];
  filteredJoined: Community[];
  joinedCommunities: Community[];
  popularRecommendations: Community[];
  posts: FeedPost[];
};
