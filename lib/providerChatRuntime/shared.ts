import type { PlatformConnection } from "../platformApis/platformConnections";

export function cleanText(value: unknown, maxLength = 240) {
  if (typeof value === "number" && Number.isFinite(value))
    return String(value).slice(0, maxLength);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export function socketKey(connection: Pick<PlatformConnection, "uid" | "provider">) {
  return `${connection.provider}:${connection.uid}`;
}

export function parseJsonRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "string") {
    return parseJsonRecord(JSON.parse(value));
  }
  return typeof value === "object" && value ? (value as Record<string, unknown>) : null;
}

export function getKickPusherUrl() {
  const key = process.env.KICK_PUSHER_APP_KEY?.trim() || "32cbd69e4b950bf97679";
  const host = process.env.KICK_PUSHER_HOST?.trim() || "ws-us2.pusher.com";
  const version = process.env.KICK_PUSHER_CLIENT_VERSION?.trim() || "8.4.0-rc2";
  return `wss://${host}/app/${key}?protocol=7&client=js&version=${version}&flash=false`;
}
