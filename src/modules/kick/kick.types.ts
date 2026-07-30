import type { StreamEvent } from "../../models/StreamEvent";

export type KickCollectedEvent = Omit<StreamEvent, "platform"> & {
  platform?: "kick";
};

export type KickIngestEventInput = {
  creatorId: string;
  viewerName: string;
  message: string;
  eventType?: string;
  externalId?: string;
  giftCount?: number;
  giftAmount?: number;
  viewerCount?: number;
  createdAt: Date;
};
