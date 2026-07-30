import type { WsChannel } from "./wsTypes";

export const dev = process.env.NODE_ENV !== "production";
export const hostname = process.env.HOST ?? "127.0.0.1";
export const port = Number(process.env.PORT ?? 3000);
export const wsChannels = new Set<WsChannel>(["feed", "studio", "match"]);
export const WS_MAX_PAYLOAD_BYTES = 8 * 1024;
export const WS_MAX_CLIENTS = Number(process.env.WS_MAX_CLIENTS ?? 1500);
export const WS_MAX_CLIENTS_PER_IP = Number(process.env.WS_MAX_CLIENTS_PER_IP ?? 40);
export const WS_MESSAGE_WINDOW_MS = 10_000;
export const WS_MAX_MESSAGES_PER_WINDOW = Number(
  process.env.WS_MAX_MESSAGES_PER_WINDOW ?? 45,
);
export const WS_HEARTBEAT_MS = 30_000;
export const WS_SERVICE_URL = process.env.WS_SERVICE_URL?.trim();
export const WS_PUBLISH_SECRET = process.env.WS_PUBLISH_SECRET?.trim();
