import { createHmac, pbkdf2 as pbkdf2Callback, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Collection } from "mongodb";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";

const pbkdf2 = promisify(pbkdf2Callback);
const TOKEN_PREFIX = "meydan-local-v1";
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;
const PASSWORD_ITERATIONS = 210_000;
const PASSWORD_KEYLEN = 32;
const PASSWORD_DIGEST = "sha256";

export type LocalAuthAccount = {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  passwordHash: string;
  passwordSalt: string;
  passwordIterations: number;
  passwordDigest: string;
  createdAt: Date;
  updatedAt: Date;
};

export type LocalSessionUser = {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
};

const localAccounts = new Map<string, LocalAuthAccount>();

function base64Url(value: Buffer | string) {
  return Buffer.from(value)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function decodeBase64Url(value: string) {
  const padded = `${value}${"=".repeat((4 - (value.length % 4)) % 4)}`;
  return Buffer.from(padded.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

function sessionSecret() {
  return (
    process.env.AUTH_SESSION_SECRET ||
    process.env.PLATFORM_TOKEN_ENCRYPTION_KEY ||
    process.env.SECURITY_EVENT_SECRET ||
    "meydan-local-dev-session-secret"
  );
}

export function cleanEmail(value: unknown) {
  const email = String(value ?? "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

export function cleanDisplayName(value: unknown) {
  return String(value ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
}

function accountsCollection(): Promise<Collection<LocalAuthAccount> | null> {
  if (!hasMongoConfig()) return Promise.resolve(null);
  return getMongoDb().then((db) => db.collection<LocalAuthAccount>("auth_users"));
}

async function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const hash = await pbkdf2(
    password,
    salt,
    PASSWORD_ITERATIONS,
    PASSWORD_KEYLEN,
    PASSWORD_DIGEST,
  );
  return {
    hash: hash.toString("hex"),
    salt,
    iterations: PASSWORD_ITERATIONS,
    digest: PASSWORD_DIGEST,
  };
}

async function verifyPassword(password: string, account: LocalAuthAccount) {
  const hash = await pbkdf2(
    password,
    account.passwordSalt,
    account.passwordIterations,
    PASSWORD_KEYLEN,
    account.passwordDigest,
  );
  const stored = Buffer.from(account.passwordHash, "hex");
  return stored.length === hash.length && timingSafeEqual(stored, hash);
}

export async function findLocalAuthAccountByEmail(email: string) {
  const collection = await accountsCollection();
  if (collection) return collection.findOne({ email });
  return localAccounts.get(email) ?? null;
}

export async function findLocalAuthAccountByUid(uid: string) {
  const collection = await accountsCollection();
  if (collection) return collection.findOne({ uid });
  return Array.from(localAccounts.values()).find((item) => item.uid === uid) ?? null;
}

export async function createLocalAuthAccount(input: {
  email: string;
  password: string;
  displayName: string;
  photoURL?: string;
}) {
  const email = cleanEmail(input.email);
  const displayName = cleanDisplayName(input.displayName);
  if (!email) throw new Error("Gecerli email gerekli.");
  if (input.password.length < 6) throw new Error("Sifre en az 6 karakter olmali.");
  if (!displayName) throw new Error("Profil adi gerekli.");
  const existing = await findLocalAuthAccountByEmail(email);
  if (existing) throw new Error("Bu email ile hesap zaten var.");

  const now = new Date();
  const password = await hashPassword(input.password);
  const account: LocalAuthAccount = {
    uid: randomUUID(),
    email,
    displayName,
    photoURL: input.photoURL,
    passwordHash: password.hash,
    passwordSalt: password.salt,
    passwordIterations: password.iterations,
    passwordDigest: password.digest,
    createdAt: now,
    updatedAt: now,
  };

  const collection = await accountsCollection();
  if (collection) {
    await collection.insertOne(account);
  } else {
    localAccounts.set(email, account);
  }
  return account;
}

export async function verifyLocalAuthCredentials(email: string, password: string) {
  const account = await findLocalAuthAccountByEmail(cleanEmail(email));
  if (!account || !(await verifyPassword(password, account))) {
    throw new Error("Email veya sifre hatali.");
  }
  return account;
}

export async function updateLocalAuthPassword(input: {
  uid: string;
  currentPassword: string;
  newPassword: string;
}) {
  if (input.newPassword.length < 6) throw new Error("Yeni sifre en az 6 karakter olmali.");
  const account = await findLocalAuthAccountByUid(input.uid);
  if (!account || !(await verifyPassword(input.currentPassword, account))) {
    throw new Error("Mevcut sifre hatali.");
  }
  const password = await hashPassword(input.newPassword);
  const patch = {
    passwordHash: password.hash,
    passwordSalt: password.salt,
    passwordIterations: password.iterations,
    passwordDigest: password.digest,
    updatedAt: new Date(),
  };
  const collection = await accountsCollection();
  if (collection) {
    await collection.updateOne({ uid: input.uid }, { $set: patch });
  } else {
    localAccounts.set(account.email, { ...account, ...patch });
  }
}

export async function updateLocalAuthProfile(input: {
  uid: string;
  displayName?: string;
  photoURL?: string;
}) {
  const account = await findLocalAuthAccountByUid(input.uid);
  if (!account) return null;
  const patch = {
    ...(input.displayName !== undefined ? { displayName: cleanDisplayName(input.displayName) || account.displayName } : {}),
    ...(input.photoURL !== undefined ? { photoURL: input.photoURL } : {}),
    updatedAt: new Date(),
  };
  const collection = await accountsCollection();
  if (collection) {
    await collection.updateOne({ uid: input.uid }, { $set: patch });
  } else {
    localAccounts.set(account.email, { ...account, ...patch });
  }
  return { ...account, ...patch };
}

export async function deleteLocalAuthAccount(uid: string) {
  const account = await findLocalAuthAccountByUid(uid);
  if (!account) return;
  const collection = await accountsCollection();
  if (collection) await collection.deleteOne({ uid });
  else localAccounts.delete(account.email);
}

export function serializeLocalAuthUser(account: LocalAuthAccount): LocalSessionUser {
  return {
    uid: account.uid,
    email: account.email,
    displayName: account.displayName,
    photoURL: account.photoURL,
  };
}

export function createLocalSessionToken(user: LocalSessionUser) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const encodedPayload = base64Url(JSON.stringify(payload));
  const signature = base64Url(
    createHmac("sha256", sessionSecret()).update(encodedPayload).digest(),
  );
  return `${TOKEN_PREFIX}.${encodedPayload}.${signature}`;
}

export async function verifyLocalSessionToken(token: string) {
  const [prefix, encodedPayload, signature] = token.split(".");
  if (prefix !== TOKEN_PREFIX || !encodedPayload || !signature) return null;
  const expected = base64Url(
    createHmac("sha256", sessionSecret()).update(encodedPayload).digest(),
  );
  const expectedBuffer = Buffer.from(expected);
  const signatureBuffer = Buffer.from(signature);
  if (
    expectedBuffer.length !== signatureBuffer.length ||
    !timingSafeEqual(expectedBuffer, signatureBuffer)
  ) {
    return null;
  }
  const payload = JSON.parse(decodeBase64Url(encodedPayload).toString("utf8")) as
    | (LocalSessionUser & { exp?: number })
    | null;
  if (!payload?.uid || !payload.email || !payload.exp) return null;
  if (payload.exp < Math.floor(Date.now() / 1000)) return null;
  const account = await findLocalAuthAccountByUid(payload.uid);
  if (!account) return null;
  return serializeLocalAuthUser(account);
}
