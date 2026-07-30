import dotenv from "dotenv";
import { AsyncLocalStorage } from "node:async_hooks";
import { createServer,type IncomingMessage,type ServerResponse } from "node:http";
import type { Socket } from "node:net";
import { WebSocket,WebSocketServer } from "ws";
import { feedRealtimeBus,type FeedRealtimeEvent } from "./lib/feedService/feedRealtime";
import { bootstrapProviderChatListeners } from "./lib/providerChatRuntime/providerChatRuntime";
import { studioRealtimeBus,type StudioRealtimeEvent } from "./lib/studio/studioRealtime";
import { bootstrapStudioSnapshotCollector } from "./lib/studio/studioSnapshotCollector";
import { bootstrapKickAnalyticsCollector } from "./src/modules/kick/kick.collector";
import { broadcast,disconnect,handleChat,handleJoin,handleReact,handleRematch,handleTyping,handleValidate,publishToWebsocketService,send } from "./server/matchRuntime";
import { WS_HEARTBEAT_MS,WS_MAX_CLIENTS,WS_MAX_CLIENTS_PER_IP,WS_MAX_PAYLOAD_BYTES } from "./server/wsConfig";
import { clients,wsConnectionsByIp } from "./server/wsState";
import type { Client,ClientMessage } from "./server/wsTypes";
import { getWsClientIp,handleStudioQuizNodeRequest,incrementWsIp,isAllowedWsOrigin,isWsRateLimited,parseWsChannels,rejectWsUpgrade,sendWsError } from "./server/wsUtils";

dotenv.config({ path: ".env.local" });
dotenv.config();

const runtimeGlobal = globalThis as typeof globalThis & {
  AsyncLocalStorage?: typeof AsyncLocalStorage;
};

runtimeGlobal.AsyncLocalStorage ??= AsyncLocalStorage;

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 3000);

async function main() {
  let nextReady = false;
  let handle: ((req: IncomingMessage, res: ServerResponse) => void) | null = null;

  const server = createServer((req, res) => {
    const pathname = new URL(req.url ?? "/", `http://${req.headers.host ?? `${hostname}:${port}`}`)
      .pathname;
    if (!nextReady) {
      res.statusCode = 503;
      res.setHeader("content-type", "text/plain; charset=utf-8");
      res.end("Meydan is starting");
      return;
    }
    if (pathname === "/api/studio-quiz" || pathname === "/api/studio-quiz/public") {
      // Studio quiz is handled in this custom server so chat votes, random links,
      // and realtime updates all share the same in-memory store.
      void handleStudioQuizNodeRequest(
        req,
        res,
        pathname === "/api/studio-quiz/public",
      ).catch((error) => {
        console.error("studio-quiz-route-failed", error);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader("content-type", "application/json");
        }
        res.end(JSON.stringify({ error: "Quiz servisi yanıt veremedi." }));
      });
      return;
    }
    handle?.(req, res);
  });

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: WS_MAX_PAYLOAD_BYTES,
    perMessageDeflate: false,
  });

  server.on("upgrade", (req, socket, head) => {
    const requestUrl = new URL(
      req.url ?? "/",
      `http://${req.headers.host ?? `${hostname}:${port}`}`,
    );
    const pathname = requestUrl.pathname;

    if (pathname !== "/ws") {
      return;
    }

    const netSocket = socket as Socket;
    if (process.env.ENABLE_LEGACY_WS !== "1") {
      rejectWsUpgrade(netSocket, 404, "Not Found");
      return;
    }

    if (!isAllowedWsOrigin(req)) {
      rejectWsUpgrade(netSocket, 403, "Forbidden");
      return;
    }

    const ip = getWsClientIp(req);
    if (clients.size >= WS_MAX_CLIENTS) {
      rejectWsUpgrade(netSocket, 503, "Service Unavailable");
      return;
    }
    if ((wsConnectionsByIp.get(ip) ?? 0) >= WS_MAX_CLIENTS_PER_IP) {
      rejectWsUpgrade(netSocket, 429, "Too Many Requests");
      return;
    }
    if (parseWsChannels(req).size === 0) {
      rejectWsUpgrade(netSocket, 400, "Bad Request");
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (socket, req) => {
    const ip = getWsClientIp(req);
    incrementWsIp(ip);
    const client: Client = {
      id: crypto.randomUUID(),
      ip,
      channels: parseWsChannels(req),
      isAlive: true,
      messageCount: 0,
      messageWindowStartedAt: Date.now(),
      rejectedMessages: 0,
      name: "",
      normalizedName: "",
      socket,
    };
    clients.set(client.id, client);
    send(client, { type: "connected", clientId: client.id });

    socket.on("pong", () => {
      client.isAlive = true;
    });

    socket.on("message", (data, isBinary) => {
      if (isBinary) {
        socket.close(1003, "Binary messages are not supported");
        return;
      }
      if (isWsRateLimited(client)) {
        socket.close(1008, "Message rate limit exceeded");
        return;
      }

      let message: Record<string, unknown>;
      try {
        const parsed = JSON.parse(data.toString()) as unknown;
        message =
          parsed && typeof parsed === "object"
            ? (parsed as Record<string, unknown>)
            : {};
      } catch {
        sendWsError(client, "Gecersiz mesaj.");
        return;
      }

      if (message.type === "ping") {
        send(client, { type: "pong" });
        return;
      }

      if (typeof message.type !== "string") {
        sendWsError(client, "Gecersiz mesaj tipi.");
        return;
      }

      if (!client.channels.has("match")) {
        sendWsError(client, "Bu WebSocket kanali komut kabul etmiyor.");
        return;
      }

      if (message.type === "validate") {
        handleValidate(
          client,
          typeof message.name === "string" ? message.name : "",
          typeof message.accessCode === "string" ? message.accessCode : undefined,
          typeof message.requestId === "number" ? message.requestId : 0,
        );
        return;
      } else if (message.type === "join") {
        handleJoin(
          client,
          typeof message.name === "string" ? message.name : "",
          typeof message.accessCode === "string" ? message.accessCode : undefined,
          typeof message.profilePic === "string" ? message.profilePic : undefined,
          typeof message.userId === "string" ? message.userId : undefined,
          typeof message.authToken === "string" ? message.authToken : undefined,
          message.matchPrefs && typeof message.matchPrefs === "object"
            ? (message.matchPrefs as ClientMessage & { type: "join" })["matchPrefs"]
            : undefined,
        ).catch(() => sendWsError(client, "Match oturumu baslatilamadi."));
        return;
      } else if (message.type === "chat") {
        handleChat(client, typeof message.text === "string" ? message.text : "").catch(
          () => sendWsError(client, "Mesaj denetlenemedi."),
        );
        return;
      } else if (message.type === "typing") {
        handleTyping(client, Boolean(message.active));
        return;
      } else if (message.type === "react") {
        handleReact(
          client,
          typeof message.messageId === "string" ? message.messageId : "",
          typeof message.emoji === "string" ? message.emoji : "",
        );
        return;
      } else if (message.type === "rematch") {
        handleRematch(client);
        return;
      }

      sendWsError(client, "Desteklenmeyen mesaj tipi.");
    });

    socket.on("close", () => disconnect(client));
  });

  const heartbeatTimer = setInterval(() => {
    clients.forEach((client) => {
      if (client.socket.readyState !== WebSocket.OPEN) return;
      if (!client.isAlive) {
        client.socket.terminate();
        return;
      }
      client.isAlive = false;
      client.socket.ping();
    });
  }, WS_HEARTBEAT_MS);
  heartbeatTimer.unref();

  feedRealtimeBus.on("feed-event", (event: FeedRealtimeEvent) => {
    broadcast(event, "feed");
    void publishToWebsocketService("feed", event);
  });

  studioRealtimeBus.on("studio-event", (event: StudioRealtimeEvent) => {
    broadcast(event, "studio");
    void publishToWebsocketService("studio", event);
  });

  server.listen(port, hostname, () => {
    console.log(`Meydan ready on http://${hostname}:${port}`);
  });

  const { default: next } = await import("next");
  const app = next({ dev, hostname, port, webpack: true });
  handle = app.getRequestHandler();
  await app.prepare();
  nextReady = true;
  console.log("Meydan Next app prepared");

  if (process.env.BOOTSTRAP_PROVIDER_CHAT_LISTENERS === "1") {
    void bootstrapProviderChatListeners().catch(() => null);
  }
  bootstrapStudioSnapshotCollector();
  bootstrapKickAnalyticsCollector();
}

void main().catch((error) => {
  console.error("meydan-server-start-failed", error);
  process.exitCode = 1;
});
