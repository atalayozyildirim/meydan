export type StreamEventType =
  | "chat_message"
  | "new_subscriber"
  | "gift_sub"
  | "kick"
  | "follow"
  | "support";

export type StreamEvent = {
  creatorId: string;
  platform: "kick" | "twitch";
  type: StreamEventType;
  username?: string;
  message?: string;
  amount?: number;
  giftCount?: number;
  metadata?: Record<string, unknown>;
  createdAt: Date;
};
