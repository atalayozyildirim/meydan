import type { UserProfile } from "../../context/AuthContext";
import type { BadgeDefinition } from "../../lib/badge/badges";

export type AdminReport = {
  id: string;
  type: "feed" | "match";
  reporterId: string;
  reporterName: string;
  reportedUserId?: string;
  reportedName?: string;
  targetId?: string;
  targetText?: string;
  reason: string;
  reporterIp: string;
  userAgent?: string;
  createdAt: string;
  status: "open" | "reviewed";
};

export type AdminSocialProfile = Partial<UserProfile> & {
  uid: string;
  createdAt?: string;
  updatedAt?: string;
};

export type AdminBadge = BadgeDefinition & {
  createdAt?: string;
};

export type IdentityRequest = {
  id: string;
  uid: string;
  displayName: string;
  hasPhoneNumber?: boolean;
  creatorLinks?: {
    kickUsername?: string;
    twitchUsername?: string;
    youtubeUrl?: string;
    note?: string;
  };
  status: "pending" | "approved" | "rejected";
  createdAt: string;
};

export type FireLogItem = {
  id: string;
  senderId?: string;
  receiverId?: string;
  uid?: string;
  ip?: string;
  action?: string;
  status?: string;
  type?: string;
  amount?: number;
  createdAt?: string;
};

export type VerificationAttempt = {
  id: string;
  uid: string;
  displayName?: string;
  event: "answer" | "complete";
  questionId?: string;
  skill?: string;
  kind?: string;
  correct?: boolean;
  score?: number;
  total?: number;
  durationMs?: number;
  createdAt?: string;
};

export type SecurityData = {
  summary?: {
    failedCount: number;
    fraudCount: number;
    vpnCount: number;
  };
  auditLogs?: FireLogItem[];
  securityEvents?: FireLogItem[];
};

export type AdminStorePackage = {
  id: string;
  title?: string;
  tokens: number;
  priceLabel: string;
  currency: string;
  amountMinor: number;
  paymentAccountId?: string;
  gatewayPriceId?: string;
  active: boolean;
};

export type AdminStoreBadgeProduct = {
  id: string;
  name: string;
  price: string;
  currency: string;
  amountMinor: number;
  tone: BadgeDefinition["tone"];
  active: boolean;
};

export type AdminStoreSettings = {
  tokenPackages: AdminStorePackage[];
  badgeProducts: AdminStoreBadgeProduct[];
  boost: {
    cost: number;
    durationMinutes: number;
  };
  maintenance: {
    enabled: boolean;
    message?: string;
  };
};
