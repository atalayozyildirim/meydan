import type { LocalAuthUser } from "../../lib/auth/localAuthClient";

export type Step =
  | "auth"
  | "profile"
  | "quiz"
  | "feed"
  | "approved"
  | "match"
  | "blocked";
export type ConnectionState = "connecting" | "connected" | "offline";
export type MatchState = "idle" | "waiting" | "matched";

export type Partner = {
  userId?: string;
  name: string;
  initial: string;
  compatibility: string;
  bot: boolean;
  profilePic?: string;
  city?: string;
  distanceKm?: number;
};

export type ChatMessage = {
  id: string;
  from: string;
  name: string;
  text: string;
  sentAt: string;
  reactions?: Record<string, number>;
};

export type OnlineUser = {
  id: string;
  name: string;
  initial: string;
  status: "waiting" | "matched";
  matchedWith?: string;
  istestTwo: boolean;
  isAta: boolean;
  profilePic?: string;
};

export type FeedPost = {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  createdAt: string;
  likes: number;
  replies: number;
};

export type ServerMessage =
  | { type: "connected"; clientId: string }
  | { type: "online-users"; users: OnlineUser[] }
  | { type: "waiting"; text: string }
  | {
      type: "matched";
      roomId: string;
      special?: boolean;
      partner: Partner;
      text?: string;
    }
  | { type: "message"; roomId: string; message: ChatMessage }
  | { type: "reaction"; messageId: string; emoji: string; from: string }
  | { type: "typing"; active: boolean; name: string }
  | { type: "peer-left"; text: string }
  | { type: "validated"; requestId: number; isAta: boolean }
  | { type: "error"; text: string };

export type StoredSession = {
  name: string;
  ataCode?: string;
  step: Step;
  approved: boolean;
  profilePic?: string;
};

export type AuthUser = LocalAuthUser | null;
