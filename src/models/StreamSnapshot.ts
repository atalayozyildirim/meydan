export type StreamSnapshot = {
  creatorId: string;
  platform: "kick" | "twitch";
  isLive: boolean;
  viewerCount: number;
  followersCount: number;
  subscriberCount: number;
  title?: string;
  category?: string;
  collectedAt: Date;
  createdAt: Date;
};
