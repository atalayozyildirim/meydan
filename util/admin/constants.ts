import type { AdminStoreSettings } from "./types";

export const USERS_PER_PAGE = 8;
export const REPORTS_PER_PAGE = 8;
export const DIRECTORY_USERS_PER_PAGE = 7;
export const CUSTOM_BADGE_NAME_MAX_LENGTH = 32;

export const emptyStoreSettings: AdminStoreSettings = {
  tokenPackages: [],
  badgeProducts: [],
  boost: {
    cost: 12,
    durationMinutes: 30,
  },
  maintenance: {
    enabled: false,
    message: "",
  },
};
