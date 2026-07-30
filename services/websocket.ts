import dotenv from "dotenv";
import { getMongoDb, hasMongoConfig } from "../lib/db/mongodb";
import { verifyAuthRequest } from "../lib/server/serverAuth";
import {
  applyContentSafetyBan,
  evaluateContentSafetyWithModel,
} from "../lib/util/contentSafety";

dotenv.config({ path: ".env.local" });
dotenv.config();

type WsChannel = "feed" | "studio" | "match";

type Client = {
  id: string;
  channels: Set<WsChannel>;
  ip: string;
  messageCount: number;
  messageWindowStartedAt: number;
  rejectedMessages: number;
  userId?: string;
  authVerified?: boolean;
  authEmail?: string;
  name: string;
  normalizedName: string;
  socket: ServerWebSocket<Client>;
  roomId?: string;
  matchedWith?: string;
  avoidNextMatchWith?: string;
  isAtaOwner?: boolean;
  profilePic?: string;
  city?: string;
  lat?: number;
  lng?: number;
  maxDistanceKm?: number;
  strictCity?: boolean;
};

const clients = new Map<string, Client>();
const waitingQueue: string[] = [];
const connectionsByIp = new Map<string, number>();
const wsChannels = new Set<WsChannel>(["feed", "studio", "match"]);
const port = Number(process.env.WS_PORT ?? 3001);
const hostname = process.env.WS_HOST ?? "0.0.0.0";
const maxClients = Number(process.env.WS_MAX_CLIENTS ?? 1500);
const maxClientsPerIp = Number(process.env.WS_MAX_CLIENTS_PER_IP ?? 40);
const maxMessagesPerWindow = Number(process.env.WS_MAX_MESSAGES_PER_10S ?? 35);
const messageWindowMs = 10_000;
const publishSecret = process.env.WS_PUBLISH_SECRET?.trim();
const ataAccessCode = process.env.ATA_ACCESS_CODE?.trim();
const allowedOriginHosts = getAllowedOriginHosts();
const cisemNames = new Set([
  "cisem",
  "zeynep cisem",
  "zeynepcisem",
  "Cisem",
  "çisem",
  "Çisem",
  "Zeynep Çisem",
  "zeynep çisem",
  "Zeynep çisem",
  "zeynep Çisem",
  "Zeynep Doğan",
]);

function getAllowedOriginHosts() {
  const configured = (process.env.WS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => normalizeOriginHost(origin.trim()) || origin.trim().toLocaleLowerCase("en-US"))
    .filter(Boolean);

  return new Set(["meydan.world", "www.meydan.world", "localhost", "127.0.0.1", "[::1]", ...configured]);
}

function normalizeOriginHost(value: string) {
  try {
    return new URL(value).host.toLocaleLowerCase("en-US");
  } catch {
    return "";
  }
}

function isLocalHost(host: string) {
  return host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
}

function isAllowedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return process.env.WS_ALLOW_EMPTY_ORIGIN === "1";
  const originHost = normalizeOriginHost(origin);
  if (!originHost) return false;
  return allowedOriginHosts.has(originHost) || isLocalHost(originHost);
}

function getClientIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  ).slice(0, 80);
}

function parseChannels(url: URL) {
  const channelParam = url.searchParams.get("channel");
  if (!channelParam) return new Set<WsChannel>(["feed", "studio", "match"]);
  const channels = channelParam
    .split(",")
    .map((item) => item.trim())
    .filter((item): item is WsChannel => wsChannels.has(item as WsChannel));
  return new Set(channels);
}

function incrementIp(ip: string) {
  connectionsByIp.set(ip, (connectionsByIp.get(ip) ?? 0) + 1);
}

function decrementIp(ip: string) {
  const next = (connectionsByIp.get(ip) ?? 1) - 1;
  if (next <= 0) connectionsByIp.delete(ip);
  else connectionsByIp.set(ip, next);
}

function isRateLimited(client: Client) {
  const now = Date.now();
  if (now - client.messageWindowStartedAt > messageWindowMs) {
    client.messageWindowStartedAt = now;
    client.messageCount = 0;
  }
  client.messageCount += 1;
  return client.messageCount > maxMessagesPerWindow;
}

function send(client: Client, payload: unknown) {
  client.socket.send(JSON.stringify(payload));
}

function broadcast(payload: unknown, channel: WsChannel) {
  clients.forEach((client) => {
    if (client.channels.has(channel)) send(client, payload);
  });
}

const normalizeName = (value: string) =>
  value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replaceAll("ı", "i")
    .replaceAll("ç", "c")
    .replaceAll("ğ", "g")
    .replaceAll("ö", "o")
    .replaceAll("ş", "s")
    .replaceAll("ü", "u")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ");

const compactName = (value: string) => normalizeName(value).replaceAll(" ", "");
const isReservedAtaName = (name: string) => compactName(name) === "ata";
const isCisem = (name: string) => {
  const normalized = normalizeName(name);
  return cisemNames.has(normalized) || cisemNames.has(compactName(name));
};
const isValidAtaCode = (value = "") => Boolean(ataAccessCode) && value.trim() === ataAccessCode;

function cleanText(value: string) {
  return value.trim().slice(0, 500);
}

function sendWsError(client: Client, text: string) {
  client.rejectedMessages += 1;
  send(client, { type: "error", text });
  if (client.rejectedMessages >= 4) client.socket.close(1008, "Too many invalid messages");
}

async function verifyMatchAuth(client: Client, message: Record<string, unknown>) {
  const userId =
    typeof message.userId === "string" ? message.userId.trim().slice(0, 160) : "";
  const authToken = typeof message.authToken === "string" ? message.authToken.trim() : "";
  if (client.authVerified && client.userId && (!userId || userId === client.userId)) {
    return { uid: client.userId, email: client.authEmail ?? "" };
  }
  if (!userId || !authToken) {
    send(client, { type: "error", text: "Match icin giris tokeni gerekli." });
    return null;
  }

  const auth = await verifyAuthRequest(
    new Request("http://localhost/ws", {
      headers: { Authorization: `Bearer ${authToken}` },
    }),
    userId,
  );
  if (!auth.ok) {
    send(client, { type: "error", text: auth.error });
    return null;
  }

  if (hasMongoConfig()) {
    const db = await getMongoDb();
    const profile = await db
      .collection("profiles")
      .findOne({ uid: auth.uid }, { projection: { isBanned: 1 } });
    if (profile?.isBanned) {
      send(client, {
        type: "error",
        text: "Hesabin banli oldugu icin match sistemine giremezsin.",
      });
      client.socket.close(1008, "Banned account");
      return null;
    }
  }

  client.authVerified = true;
  client.authEmail = auth.email;
  return auth;
}

function releasePartnerForSafety(client: Client) {
  if (!client.matchedWith || client.matchedWith === "ata-bot") return;
  const partner = clients.get(client.matchedWith);
  if (!partner) return;
  partner.matchedWith = undefined;
  partner.roomId = undefined;
  send(partner, {
    type: "peer-left",
    text: "Eslesmen guvenlik kurallarini ihlal ettigi icin sohbet kapatildi.",
  });
  enqueueForRealMatch(partner);
}

async function assertMatchChatSafe(client: Client, text: string) {
  const actorId = cleanText(client.userId ?? "");
  if (!actorId || !client.authVerified) {
    send(client, { type: "error", text: "Sohbet icin dogrulanmis oturum gerekli." });
    return false;
  }

  const decision = await evaluateContentSafetyWithModel({
    scope: "match-chat",
    actorId,
    textParts: [{ label: "Match mesajı", text }],
  });
  if (decision.ok) return true;

  if (decision.action === "ban" && hasMongoConfig()) {
    const db = await getMongoDb();
    await applyContentSafetyBan({
      db,
      actorId,
      decision,
      scope: "match-chat",
    });
  }

  send(client, { type: "error", text: decision.message });
  if (decision.action === "ban") {
    releasePartnerForSafety(client);
    client.roomId = undefined;
    client.matchedWith = undefined;
    removeFromQueue(client.id);
    client.socket.close(1008, "Content safety ban");
  }
  return false;
}

function getNameValidationError(value: string) {
  const compact = compactName(value);
  if (!compact) return "Isim bos olamaz.";
  if (["amcik", "amk", "amq", "amini", "got", "ibne", "kahpe", "mal", "oc", "orospu", "pic", "sik", "sikis", "sokus", "yarak", "yarr"].some((part) => compact.includes(part))) {
    return "Bu isim kullanilamaz. Lutfen temiz bir isim sec.";
  }
  if (["ata", "cisem", "cissem"].some((part) => compact.includes(part))) {
    if (isReservedAtaName(value) || isCisem(value)) return "";
    return "Ata ve Cisem isimleri sadece ozel kullanim icin ayrildi.";
  }
  return "";
}

function isNameTaken(name: string, excludeClientId?: string) {
  const normalized = normalizeName(name);
  return [...clients.values()].some(
    (existing) =>
      existing.id !== excludeClientId &&
      existing.normalizedName === normalized &&
      existing.name.trim().length > 0,
  );
}

function removeFromQueue(clientId: string) {
  const index = waitingQueue.indexOf(clientId);
  if (index >= 0) waitingQueue.splice(index, 1);
}

function normalizeCity(value = "") {
  return normalizeName(value).slice(0, 60);
}

function toFiniteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function broadcastOnlineUsersToAtaOwners() {
  const users = [...clients.values()]
    .filter((client) => client.name.trim().length > 0)
    .map((client) => ({
      id: client.id,
      name: client.name,
      initial: client.name.charAt(0).toLocaleUpperCase("tr-TR"),
      status: client.matchedWith ? "matched" : "waiting",
      isCisem: isCisem(client.name),
      isAta: Boolean(client.isAtaOwner),
      profilePic: client.profilePic,
    }));
  clients.forEach((client) => {
    if (client.channels.has("match") && client.isAtaOwner) send(client, { type: "online-users", users });
  });
}

function matchClients(first: Client, second: Client) {
  const roomId = `room:${first.id}:${second.id}`;
  first.roomId = roomId;
  second.roomId = roomId;
  first.matchedWith = second.id;
  second.matchedWith = first.id;
  send(first, {
    type: "matched",
    roomId,
    partner: {
      name: second.name,
      userId: second.userId,
      initial: second.name.charAt(0).toLocaleUpperCase("tr-TR"),
      compatibility: "86%",
      bot: false,
      profilePic: second.profilePic,
      city: second.city,
    },
  });
  send(second, {
    type: "matched",
    roomId,
    partner: {
      name: first.name,
      userId: first.userId,
      initial: first.name.charAt(0).toLocaleUpperCase("tr-TR"),
      compatibility: "86%",
      bot: false,
      profilePic: first.profilePic,
      city: first.city,
    },
  });
  broadcastOnlineUsersToAtaOwners();
}

function enqueueForRealMatch(client: Client) {
  removeFromQueue(client.id);
  const partnerId = waitingQueue.find((id) => {
    const partner = clients.get(id);
    return partner && partner.id !== client.id && !partner.matchedWith && partner.id !== client.avoidNextMatchWith && partner.avoidNextMatchWith !== client.id;
  });
  if (!partnerId) {
    waitingQueue.push(client.id);
    send(client, {
      type: "waiting",
      text: "Gercek bir eslesme bekleniyor. Baska biri girince sohbet otomatik acilacak.",
    });
    broadcastOnlineUsersToAtaOwners();
    return;
  }
  removeFromQueue(partnerId);
  const partner = clients.get(partnerId);
  if (partner) matchClients(client, partner);
}

function handleValidate(client: Client, rawName: string, accessCode: string | undefined, requestId: number) {
  const name = cleanText(rawName);
  const validationError = getNameValidationError(name);
  if (validationError) {
    send(client, { type: "error", text: validationError });
    return;
  }
  if (isReservedAtaName(name) && !isValidAtaCode(accessCode)) {
    send(client, { type: "error", text: "Ata ismi rezerve. Bu isim sadece ozel kodla kullanilir." });
    return;
  }
  if (isNameTaken(name, client.id)) {
    send(client, { type: "error", text: "Bu isim zaten sistemde online. Lütfen başka bir isim seç." });
    return;
  }
  send(client, { type: "validated", requestId, isAta: isReservedAtaName(name) });
}

async function handleJoin(client: Client, message: Record<string, unknown>) {
  const name = cleanText(typeof message.name === "string" ? message.name : "");
  const accessCode = typeof message.accessCode === "string" ? message.accessCode : undefined;
  const validationError = getNameValidationError(name);
  if (validationError) {
    send(client, { type: "error", text: validationError });
    return;
  }
  if (isNameTaken(name, client.id)) {
    send(client, { type: "error", text: "Bu isim zaten sistemde online. Lütfen başka bir isim seç." });
    return;
  }
  if (isReservedAtaName(name) && !isValidAtaCode(accessCode)) {
    send(client, { type: "error", text: "Ata ismi rezerve. Bu isim sadece ozel kodla kullanilir." });
    return;
  }
  const auth = await verifyMatchAuth(client, message);
  if (!auth) return;
  const matchPrefs = message.matchPrefs && typeof message.matchPrefs === "object" ? message.matchPrefs as Record<string, unknown> : {};
  client.name = isReservedAtaName(name) ? "Ata" : name;
  client.userId = auth.uid;
  client.normalizedName = normalizeName(client.name);
  client.isAtaOwner = isReservedAtaName(name);
  client.profilePic = typeof message.profilePic === "string" ? message.profilePic : undefined;
  client.city = normalizeCity(typeof matchPrefs.city === "string" ? matchPrefs.city : "");
  client.lat = toFiniteNumber(matchPrefs.lat);
  client.lng = toFiniteNumber(matchPrefs.lng);
  client.maxDistanceKm = Math.max(1, Math.floor(toFiniteNumber(matchPrefs.maxDistanceKm) ?? 300));
  client.strictCity = Boolean(matchPrefs.strictCity);
  client.roomId = undefined;
  client.matchedWith = undefined;
  removeFromQueue(client.id);
  if (isCisem(name)) {
    client.roomId = `ata:${client.id}`;
    client.matchedWith = "ata-bot";
    send(client, {
      type: "matched",
      roomId: client.roomId,
      special: true,
      partner: { name: "Ata", userId: undefined, initial: "A", compatibility: "100%", bot: true },
      text: "Ata ile eslestin.",
    });
    broadcastOnlineUsersToAtaOwners();
    return;
  }
  if (client.isAtaOwner) {
    send(client, { type: "waiting", text: "Cisem bekleniyor." });
    broadcastOnlineUsersToAtaOwners();
    return;
  }
  enqueueForRealMatch(client);
}

async function handleChat(client: Client, rawText: string) {
  const text = cleanText(rawText);
  if (!text || !client.roomId || !client.matchedWith) return;
  if (!(await assertMatchChatSafe(client, text))) return;
  const payload = {
    type: "message",
    roomId: client.roomId,
    message: {
      id: crypto.randomUUID(),
      from: client.id,
      name: client.name,
      text,
      sentAt: new Date().toISOString(),
      reactions: {},
    },
  };
  send(client, payload);
  if (client.matchedWith === "ata-bot") return;
  const partner = clients.get(client.matchedWith);
  if (partner) send(partner, payload);
}

function disconnect(client: Client) {
  decrementIp(client.ip);
  removeFromQueue(client.id);
  clients.delete(client.id);
  if (!client.channels.has("match") || !client.matchedWith || client.matchedWith === "ata-bot") return;
  const partner = clients.get(client.matchedWith);
  if (!partner) return;
  partner.matchedWith = undefined;
  partner.roomId = undefined;
  send(partner, { type: "peer-left", text: "Eslesmen ayrildi. Yeni eslesme icin tekrar kuyruga alindin." });
  enqueueForRealMatch(partner);
  broadcastOnlineUsersToAtaOwners();
}

async function handlePublish(request: Request) {
  if (publishSecret && request.headers.get("x-ws-publish-secret") !== publishSecret) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as {
    channel?: WsChannel;
    event?: unknown;
  } | null;

  if (!body?.channel || !wsChannels.has(body.channel) || body.event === undefined) {
    return new Response(JSON.stringify({ error: "Invalid publish payload" }), { status: 400 });
  }

  broadcast(body.event, body.channel);
  return Response.json({ ok: true, clients: clients.size });
}

const server = Bun.serve<Client>({
  hostname,
  port,
  fetch(request, server) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json({ ok: true, clients: clients.size });
    }

    if (url.pathname === "/publish" && request.method === "POST") {
      return handlePublish(request);
    }

    if (url.pathname !== "/ws") {
      return new Response("Not Found", { status: 404 });
    }

    if (!isAllowedOrigin(request)) {
      return new Response("Forbidden", { status: 403 });
    }

    if (clients.size >= maxClients) {
      return new Response("Service Unavailable", { status: 503 });
    }

    const ip = getClientIp(request);
    if ((connectionsByIp.get(ip) ?? 0) >= maxClientsPerIp) {
      return new Response("Too Many Requests", { status: 429 });
    }

    const channels = parseChannels(url);
    if (channels.size === 0) {
      return new Response("Bad Request", { status: 400 });
    }

    const client: Client = {
      id: crypto.randomUUID(),
      channels,
      ip,
      messageCount: 0,
      messageWindowStartedAt: Date.now(),
      rejectedMessages: 0,
      name: "",
      normalizedName: "",
      socket: undefined as unknown as ServerWebSocket<Client>,
    };

    const upgraded = server.upgrade(request, { data: client });
    return upgraded ? undefined : new Response("Upgrade failed", { status: 400 });
  },
  websocket: {
    maxPayloadLength: 8 * 1024,
    open(socket) {
      const client = socket.data;
      client.socket = socket;
      clients.set(client.id, client);
      incrementIp(client.ip);
      send(client, { type: "connected", clientId: client.id });
    },
    message(socket, message) {
      const client = socket.data;
      if (isRateLimited(client)) {
        socket.close(1008, "Message rate limit exceeded");
        return;
      }
      if (message === "ping") {
        send(client, { type: "pong" });
        return;
      }
      try {
        const parsed = JSON.parse(String(message)) as Record<string, unknown>;
        if (parsed.type === "ping") {
          send(client, { type: "pong" });
          return;
        }
        if (typeof parsed.type !== "string") {
          sendWsError(client, "Gecersiz mesaj tipi.");
          return;
        }
        if (!client.channels.has("match")) {
          sendWsError(client, "Bu WebSocket kanali komut kabul etmiyor.");
          return;
        }
        if (parsed.type === "validate") {
          handleValidate(
            client,
            typeof parsed.name === "string" ? parsed.name : "",
            typeof parsed.accessCode === "string" ? parsed.accessCode : undefined,
            typeof parsed.requestId === "number" ? parsed.requestId : 0,
          );
          return;
        }
        if (parsed.type === "join") {
          handleJoin(client, parsed).catch(() =>
            sendWsError(client, "Match oturumu baslatilamadi."),
          );
          return;
        }
        if (parsed.type === "chat") {
          handleChat(client, typeof parsed.text === "string" ? parsed.text : "").catch(
            () => sendWsError(client, "Mesaj denetlenemedi."),
          );
          return;
        }
        if (parsed.type === "typing" && client.matchedWith && client.matchedWith !== "ata-bot") {
          const partner = clients.get(client.matchedWith);
          if (partner) send(partner, { type: "typing", active: Boolean(parsed.active), name: client.name });
          return;
        }
        if (parsed.type === "react" && client.matchedWith && client.matchedWith !== "ata-bot") {
          const partner = clients.get(client.matchedWith);
          if (partner) {
            send(partner, {
              type: "reaction",
              messageId: typeof parsed.messageId === "string" ? parsed.messageId : "",
              emoji: typeof parsed.emoji === "string" ? parsed.emoji : "",
              from: client.id,
            });
          }
          return;
        }
        if (parsed.type === "rematch") {
          client.roomId = undefined;
          client.matchedWith = undefined;
          enqueueForRealMatch(client);
          return;
        }
        sendWsError(client, "Desteklenmeyen mesaj tipi.");
      } catch {
        sendWsError(client, "Geçersiz mesaj.");
      }
    },
    close(socket) {
      const client = socket.data;
      disconnect(client);
    },
  },
});

console.log(`Meydan websocket service ready on ws://${server.hostname}:${server.port}/ws`);
