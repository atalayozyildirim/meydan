import type { WebSocket } from "ws";

export type Client = {
  id: string;
  ip: string;
  channels: Set<WsChannel>;
  isAlive: boolean;
  messageCount: number;
  messageWindowStartedAt: number;
  rejectedMessages: number;
  userId?: string;
  authVerified?: boolean;
  authEmail?: string;
  name: string;
  normalizedName: string;
  socket: WebSocket;
  roomId?: string;
  matchedWith?: string;
  avoidNextMatchWith?: string;
  isAtaOwner?: boolean;
  profilePic?: string;
  city?: string;
  lat?: number;
  lng?: number;
  maxDistanceKm?: number;
  strictCity?: boolean;
};

export type OnlineUser = {
  id: string;
  name: string;
  initial: string;
  status: "waiting" | "matched";
  matchedWith?: string;
  isCisem: boolean;
  isAta: boolean;
  profilePic?: string;
};
//
export type ClientMessage =
  | { type: "validate"; name: string; accessCode?: string; requestId: number }
  | {
      type: "join";
      name: string;
      accessCode?: string;
      profilePic?: string;
      userId?: string;
      authToken?: string;
      matchPrefs?: {
        city?: string;
        lat?: number;
        lng?: number;
        maxDistanceKm?: number;
        strictCity?: boolean;
      };
    }
  | { type: "chat"; text: string }
  | { type: "typing"; active: boolean }
  | { type: "rematch" }
  | { type: "react"; messageId: string; emoji: string };

export type WsChannel = "feed" | "studio" | "match";
