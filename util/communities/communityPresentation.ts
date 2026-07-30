import type { Community } from "./types";

export function getCommunityColor(badgeId: string) {
  const colors = ["#1d9bf0", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6"];
  const hash = (badgeId || "c")
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[hash % colors.length];
}

export function getCommunityInitials(name?: string) {
  return (name || "T").substring(0, 2).toLocaleUpperCase("tr-TR");
}

export function getJoinedCommunities(communities: Community[], userId?: string) {
  return communities.filter(
    (community) => community.joined || community.creatorId === userId,
  );
}

export function filterCommunities(communities: Community[], searchQuery: string) {
  const normalizedQuery = searchQuery.toLowerCase();
  return communities.filter(
    (community) =>
      community.name.toLowerCase().includes(normalizedQuery) ||
      Boolean(community.description?.toLowerCase().includes(normalizedQuery)),
  );
}

export function getPopularCommunityRecommendations(
  communities: Community[],
  userId?: string,
) {
  return communities
    .filter((community) => !community.joined && community.creatorId !== userId)
    .sort((first, second) => {
      const boostDiff =
        Number(Boolean(second.boosted)) - Number(Boolean(first.boosted));
      if (boostDiff !== 0) return boostDiff;
      return (second.memberCount || 0) - (first.memberCount || 0);
    })
    .slice(0, 4);
}
