import type { IncomingMessage, ServerResponse } from "node:http";
import type { Socket } from "node:net";
import {
  handleStudioQuizPublicRequest,
  handleStudioQuizRequest,
} from "../lib/studio/studioQuizApi";
import {
  WS_MAX_MESSAGES_PER_WINDOW,
  WS_MESSAGE_WINDOW_MS,
  dev,
  hostname,
  port,
  wsChannels,
} from "./wsConfig";
import { wsConnectionsByIp } from "./wsState";
import type { Client, WsChannel } from "./wsTypes";

export function requestHeaders(req: IncomingMessage) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      value.forEach((item) => headers.append(key, item));
    } else if (value !== undefined) {
      headers.set(key, value);
    }
  }
  return headers;
}

export function getHeaderValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function getWsClientIp(req: IncomingMessage) {
  const forwardedFor = getHeaderValue(req.headers["x-forwarded-for"]);
  const forwardedIp = forwardedFor?.split(",")[0]?.trim();
  return (forwardedIp || req.socket.remoteAddress || "unknown").slice(0, 80);
}

export function normalizeOriginHost(value: string) {
  try {
    const url = new URL(value);
    return url.host.toLocaleLowerCase("en-US");
  } catch {
    return "";
  }
}

export function isLocalHost(host: string) {
  return (
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("[::1]")
  );
}

export function getAllowedWsOriginHosts(req: IncomingMessage) {
  const requestHost =
    getHeaderValue(req.headers.host)?.toLocaleLowerCase("en-US") ?? "";
  const configuredSite = process.env.NEXT_PUBLIC_SITE_URL
    ? normalizeOriginHost(process.env.NEXT_PUBLIC_SITE_URL)
    : "";
  const configuredOrigins = (process.env.WS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map(
      (origin) =>
        normalizeOriginHost(origin.trim()) || origin.trim().toLocaleLowerCase("en-US"),
    )
    .filter(Boolean);
  const trustRequestHost = dev || process.env.WS_TRUST_REQUEST_HOST_ORIGIN === "1";
  return new Set(
    [trustRequestHost ? requestHost : "", configuredSite, ...configuredOrigins].filter(
      Boolean,
    ),
  );
}

export function isAllowedWsOrigin(req: IncomingMessage) {
  const origin = getHeaderValue(req.headers.origin);
  if (!origin) return dev || process.env.WS_ALLOW_EMPTY_ORIGIN === "1";
  const originHost = normalizeOriginHost(origin);
  if (!originHost) return false;
  const allowedHosts = getAllowedWsOriginHosts(req);
  if (allowedHosts.has(originHost)) return true;
  return dev && isLocalHost(originHost);
}

export function parseWsChannels(req: IncomingMessage) {
  const url = new URL(
    req.url ?? "/",
    `http://${req.headers.host ?? `${hostname}:${port}`}`,
  );
  const channelParam = url.searchParams.get("channel");
  if (!channelParam) return new Set<WsChannel>(["feed", "studio", "match"]);
  const requested = channelParam
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const channels = requested.filter((item): item is WsChannel =>
    wsChannels.has(item as WsChannel),
  );
  return new Set<WsChannel>(channels);
}

export function rejectWsUpgrade(socket: Socket, status: number, message: string) {
  socket.write(
    `HTTP/1.1 ${status} ${message}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
  );
  socket.destroy();
}

export function incrementWsIp(ip: string) {
  wsConnectionsByIp.set(ip, (wsConnectionsByIp.get(ip) ?? 0) + 1);
}

export function decrementWsIp(ip: string) {
  const next = (wsConnectionsByIp.get(ip) ?? 1) - 1;
  if (next <= 0) wsConnectionsByIp.delete(ip);
  else wsConnectionsByIp.set(ip, next);
}

export function isWsRateLimited(client: Client) {
  const now = Date.now();
  if (now - client.messageWindowStartedAt > WS_MESSAGE_WINDOW_MS) {
    client.messageWindowStartedAt = now;
    client.messageCount = 0;
  }
  client.messageCount += 1;
  return client.messageCount > WS_MAX_MESSAGES_PER_WINDOW;
}

export function sendWsError(client: Client, text: string) {
  client.rejectedMessages += 1;
  if (client.socket.readyState === 1) {
    client.socket.send(JSON.stringify({ type: "error", text }));
  }
  if (client.rejectedMessages >= 4) {
    client.socket.close(1008, "Too many invalid messages");
  }
}

export async function readNodeBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export async function sendWebResponse(res: ServerResponse, response: Response) {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  res.end(Buffer.from(await response.arrayBuffer()));
}

export async function toWebRequest(req: IncomingMessage) {
  const url = new URL(
    req.url ?? "/",
    `http://${req.headers.host ?? `${hostname}:${port}`}`,
  );
  const method = req.method ?? "GET";
  const init: RequestInit & { duplex?: "half" } = {
    method,
    headers: requestHeaders(req),
  };
  if (!["GET", "HEAD"].includes(method.toUpperCase())) {
    init.body = await readNodeBody(req);
    init.duplex = "half";
  }
  return new Request(url, init);
}

export async function handleStudioQuizNodeRequest(
  req: IncomingMessage,
  res: ServerResponse,
  publicRoute: boolean,
) {
  const request = await toWebRequest(req);
  const response = publicRoute
    ? await handleStudioQuizPublicRequest(request)
    : await handleStudioQuizRequest(request);
  await sendWebResponse(res, response);
}
