export type TokenPackage = {
  id: string;
  title?: string;
  tokens: number;
  priceLabel: string;
  currency?: string;
};

export type BadgeProduct = {
  id: string;
  name: string;
  price: string;
  currency?: string;
  tone: string;
};

export type BoostConfig = {
  cost: number;
  durationMinutes: number;
};

export type BoostTarget = "community" | "profile" | "feed";

export type FireSummary = {
  sentFire: number;
  receivedFire: number;
  withdrawnFire: number;
};

export type FireTransactionItem = {
  id: string;
  senderId: string;
  receiverId: string;
  postId?: string;
  amount: number;
  type: "send" | "withdraw";
  createdAt: string;
};

export type FireFilter = "all" | "received" | "sent" | "withdraw";

export type PlatformConnectionItem = {
  provider?: string;
  login?: string;
  displayName?: string;
};

export type StripeConnectState = {
  connected: boolean;
  eligible: boolean;
  stripeConnect?: {
    accountId?: string;
    payoutsEnabled?: boolean;
    detailsSubmitted?: boolean;
    disabledReason?: string;
  };
};

export type OwnedCommunity = {
  id: string;
  name: string;
  avatarUrl?: string;
  memberCount: number;
  boosted?: boolean;
};

export type CreatorApplicationDraft = Partial<{
  phoneNumber: string;
  primaryPlatform: string;
  kickUsername: string;
  twitchUsername: string;
  youtubeUrl: string;
  creatorNote: string;
}>;

export type WalletData = {
  walletId: string;
  tokenPackages: TokenPackage[];
  badgeProducts: BadgeProduct[];
  boost?: BoostConfig;
  boostTargets?: Record<BoostTarget, { active: boolean; expiresAt?: string }>;
  fireSummary: FireSummary;
  fireTransactions: FireTransactionItem[];
  identityStatus: string;
};
