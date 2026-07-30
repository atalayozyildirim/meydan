"use client";

export const LOCAL_AUTH_TOKEN_KEY = "meydan:local-auth-token";
export const LOCAL_AUTH_USER_KEY = "meydan:local-auth-user";

export type LocalAuthUserData = {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
};

export type LocalAuthUser = LocalAuthUserData & {
  providerData: Array<{
    providerId: string;
    uid?: string;
    email?: string;
    displayName?: string;
    photoURL?: string;
  }>;
  getIdToken: () => Promise<string>;
  reload: () => Promise<void>;
  toJSON: () => {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string;
    providerData: LocalAuthUser["providerData"];
  };
};

function readStorage(key: string) {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeStorage(key: string, value: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Auth falls back to in-memory state for the current render.
  }
}

export function getStoredAuthToken() {
  return readStorage(LOCAL_AUTH_TOKEN_KEY);
}

export function setStoredAuthToken(token: string) {
  writeStorage(LOCAL_AUTH_TOKEN_KEY, token);
}

export function clearStoredAuthToken() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LOCAL_AUTH_TOKEN_KEY);
    window.localStorage.removeItem(LOCAL_AUTH_USER_KEY);
  } catch {
    // Best effort logout cleanup.
  }
}

export function readStoredAuthUserData() {
  const raw = readStorage(LOCAL_AUTH_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as LocalAuthUserData;
  } catch {
    return null;
  }
}

export function writeStoredAuthUserData(user: LocalAuthUserData) {
  writeStorage(LOCAL_AUTH_USER_KEY, JSON.stringify(user));
}

export function createLocalAuthUser(
  data: LocalAuthUserData,
  getToken: () => string = getStoredAuthToken,
): LocalAuthUser {
  const providerData = [
    {
      providerId: "password",
      uid: data.uid,
      email: data.email,
      displayName: data.displayName,
      photoURL: data.photoURL,
    },
  ];
  return {
    ...data,
    providerData,
    async getIdToken() {
      return getToken();
    },
    async reload() {
      return;
    },
    toJSON() {
      return {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        photoURL: data.photoURL,
        providerData,
      };
    },
  };
}
