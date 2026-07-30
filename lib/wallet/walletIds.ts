import { randomBytes } from "node:crypto";

const WALLET_ID_PATTERN = /^wlt_[A-Za-z0-9_-]{20,80}$/;

export function createWalletId() {
  return `wlt_${randomBytes(18).toString("base64url")}`;
}

export function isWalletId(value: unknown): value is string {
  return typeof value === "string" && WALLET_ID_PATTERN.test(value);
}
