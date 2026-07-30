import {
  applyContentSafetyBan,
  evaluateContentSafetyWithModel,
} from "../lib/util/contentSafety";
import { getMongoDb, hasMongoConfig } from "../lib/db/mongodb";
import { verifyAuthRequest } from "../lib/server/serverAuth";
import {
  getNameValidationError,
  isCisem,
  isReservedAtaName,
  isValidAtaCode,
  normalizeName,
} from "./matchRules";
import { WS_PUBLISH_SECRET, WS_SERVICE_URL } from "./wsConfig";
import { clients, waitingQueue } from "./wsState";
import type { Client, OnlineUser, WsChannel } from "./wsTypes";
import { decrementWsIp } from "./wsUtils";

export function isNameTaken(name: string, excludeClientId?: string) {
  const normalized = normalizeName(name);
  return [...clients.values()].some(
    (existing) =>
      existing.id !== excludeClientId &&
      existing.normalizedName === normalized &&
      existing.name.trim().length > 0,
  );
}

export function handleValidate(
  client: Client,
  rawName: string,
  accessCode: string | undefined,
  requestId: number,
) {
  const name = cleanText(rawName);
  if (!name) {
    send(client, { type: "error", text: "Isim bos olamaz." });
    return;
  }

  const validationError = getNameValidationError(name);
  if (validationError) {
    send(client, { type: "error", text: validationError });
    return;
  }

  if (isReservedAtaName(name)) {
    if (!isValidAtaCode(accessCode)) {
      send(client, {
        type: "error",
        text: "Ata ismi rezerve. Bu isim sadece ozel kodla kullanilir.",
      });
      return;
    }

    send(client, { type: "validated", requestId, isAta: true });
    return;
  }

  if (isNameTaken(name, client.id)) {
    send(client, {
      type: "error",
      text: "Bu isim zaten sistemde online. Lütfen başka bir isim seç.",
    });
    return;
  }

  send(client, { type: "validated", requestId, isAta: false });
}

export function send(client: Client, payload: unknown) {
  if (client.socket.readyState === WebSocket.OPEN) {
    client.socket.send(JSON.stringify(payload));
  }
}

export function broadcast(payload: unknown, channel?: WsChannel) {
  clients.forEach((client) => {
    if (!channel || client.channels.has(channel)) send(client, payload);
  });
}

export async function publishToWebsocketService(
  channel: "feed" | "studio",
  event: unknown,
) {
  if (!WS_SERVICE_URL) return;
  const url = new URL("/publish", WS_SERVICE_URL);
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (WS_PUBLISH_SECRET) headers["x-ws-publish-secret"] = WS_PUBLISH_SECRET;
  await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ channel, event }),
  }).catch(() => null);
}

export function getOnlineUsersForAta() {
  return [...clients.values()]
    .filter((client) => client.name.trim().length > 0)
    .map<OnlineUser>((client) => {
      const partner =
        client.matchedWith && client.matchedWith !== "ata-bot"
          ? clients.get(client.matchedWith)
          : undefined;

      return {
        id: client.id,
        name: client.name,
        initial: client.name.charAt(0).toLocaleUpperCase("tr-TR"),
        status: client.matchedWith ? "matched" : "waiting",
        matchedWith: client.matchedWith === "ata-bot" ? "Ata bot" : partner?.name,
        isCisem: isCisem(client.name),
        isAta: Boolean(client.isAtaOwner),
        profilePic: client.profilePic,
      };
    })
    .sort((first, second) => {
      if (first.isAta !== second.isAta) return first.isAta ? -1 : 1;
      if (first.isCisem !== second.isCisem) return first.isCisem ? -1 : 1;
      return first.name.localeCompare(second.name, "tr");
    });
}

export function broadcastOnlineUsersToAtaOwners() {
  const users = getOnlineUsersForAta();
  clients.forEach((client) => {
    if (client.channels.has("match") && client.isAtaOwner) {
      send(client, { type: "online-users", users });
    }
  });
}

export function cleanText(value: string) {
  return value.trim().slice(0, 500);
}

async function verifyMatchAuth(
  client: Client,
  userId: string | undefined,
  authToken: string | undefined,
) {
  const safeUserId = typeof userId === "string" ? userId.trim().slice(0, 160) : "";
  const safeToken = typeof authToken === "string" ? authToken.trim() : "";
  if (client.authVerified && client.userId && (!safeUserId || safeUserId === client.userId)) {
    return { uid: client.userId, email: client.authEmail ?? "" };
  }
  if (!safeUserId || !safeToken) {
    send(client, { type: "error", text: "Match icin giris tokeni gerekli." });
    return null;
  }

  const auth = await verifyAuthRequest(
    new Request("http://localhost/ws", {
      headers: { Authorization: `Bearer ${safeToken}` },
    }),
    safeUserId,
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
    releasePartner(
      client,
      "Eslesmen guvenlik kurallarini ihlal ettigi icin sohbet kapatildi.",
    );
    client.roomId = undefined;
    client.matchedWith = undefined;
    removeFromQueue(client.id);
    client.socket.close(1008, "Content safety ban");
  }
  return false;
}

export function removeFromQueue(clientId: string) {
  const index = waitingQueue.indexOf(clientId);
  if (index >= 0) waitingQueue.splice(index, 1);
}

export function normalizeCity(value = "") {
  return normalizeName(value).slice(0, 60);
}

export function toFiniteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function haversineKm(
  firstLat: number,
  firstLng: number,
  secondLat: number,
  secondLng: number,
) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(secondLat - firstLat);
  const dLng = toRad(secondLng - firstLng);
  const lat1 = toRad(firstLat);
  const lat2 = toRad(secondLat);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return earthRadiusKm * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function getDistanceKm(first: Client, second: Client) {
  if (
    first.lat === undefined ||
    first.lng === undefined ||
    second.lat === undefined ||
    second.lng === undefined
  ) {
    return undefined;
  }
  return haversineKm(first.lat, first.lng, second.lat, second.lng);
}

export function isMatchCompatible(first: Client, second: Client) {
  const firstCity = normalizeCity(first.city);
  const secondCity = normalizeCity(second.city);
  if (
    (first.strictCity || second.strictCity) &&
    firstCity &&
    secondCity &&
    firstCity !== secondCity
  ) {
    return false;
  }

  const distanceKm = getDistanceKm(first, second);
  if (distanceKm === undefined) return true;

  const firstMax = Math.max(1, Math.floor(first.maxDistanceKm ?? 300));
  const secondMax = Math.max(1, Math.floor(second.maxDistanceKm ?? 300));
  return distanceKm <= firstMax && distanceKm <= secondMax;
}

export function matchClients(first: Client, second: Client) {
  const roomId = `room:${first.id}:${second.id}`;
  first.roomId = roomId;
  second.roomId = roomId;
  first.matchedWith = second.id;
  second.matchedWith = first.id;
  const distanceKm = getDistanceKm(first, second);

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
      distanceKm: distanceKm !== undefined ? Math.round(distanceKm) : undefined,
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
      distanceKm: distanceKm !== undefined ? Math.round(distanceKm) : undefined,
    },
  });
  broadcastOnlineUsersToAtaOwners();
}

export function matchCisemWithAta(cisem: Client, ata: Client) {
  const roomId = `ata-real:${cisem.id}:${ata.id}`;
  cisem.roomId = roomId;
  ata.roomId = roomId;
  cisem.matchedWith = ata.id;
  ata.matchedWith = cisem.id;

  send(cisem, {
    type: "matched",
    roomId,
    special: true,
    partner: {
      name: "Ata",
      userId: ata.userId,
      initial: "A",
      compatibility: "100%",
      bot: false,
    },
    text: "Ata ile eslestin.",
  });

  send(ata, {
    type: "matched",
    roomId,
    special: true,
    partner: {
      name: cisem.name,
      userId: cisem.userId,
      initial: cisem.name.charAt(0).toLocaleUpperCase("tr-TR"),
      compatibility: "100%",
      bot: false,
      profilePic: cisem.profilePic,
    },
    text: "Cisem ile eslestin.",
  });
  broadcastOnlineUsersToAtaOwners();
}

export function findAvailableAtaOwner() {
  return [...clients.values()].find(
    (candidate) => candidate.isAtaOwner && !candidate.matchedWith,
  );
}

export function findCisemWaitingForAta() {
  return [...clients.values()].find(
    (candidate) =>
      isCisem(candidate.name) &&
      (!candidate.matchedWith || candidate.matchedWith === "ata-bot"),
  );
}

export function releasePartner(client: Client, text: string) {
  if (!client.matchedWith || client.matchedWith === "ata-bot") return;

  const partner = clients.get(client.matchedWith);
  if (!partner) return;

  partner.matchedWith = undefined;
  partner.roomId = undefined;

  if (partner.isAtaOwner) {
    send(partner, { type: "waiting", text: "Cisem bekleniyor." });
    return;
  }

  if (isCisem(partner.name)) {
    partner.roomId = `ata:${partner.id}`;
    partner.matchedWith = "ata-bot";
    send(partner, {
      type: "matched",
      roomId: partner.roomId,
      special: true,
      partner: {
        name: "Ata",
        userId: undefined,
        initial: "A",
        compatibility: "100%",
        bot: true,
      },
      text: "Ata ile eslestin.",
    });
    return;
  }

  send(partner, { type: "peer-left", text });
  enqueueForRealMatch(partner);
}

export function enqueueForRealMatch(client: Client) {
  removeFromQueue(client.id);

  const partnerId = waitingQueue.find((id) => {
    const partner = clients.get(id);
    return (
      partner &&
      partner.id !== client.id &&
      !partner.matchedWith &&
      partner.id !== client.avoidNextMatchWith &&
      partner.avoidNextMatchWith !== client.id &&
      isMatchCompatible(client, partner)
    );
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
  if (!partner) return;
  client.avoidNextMatchWith = undefined;
  partner.avoidNextMatchWith = undefined;
  matchClients(client, partner);
}

export async function handleJoin(
  client: Client,
  rawName: string,
  accessCode?: string,
  profilePic?: string,
  userId?: string,
  authToken?: string,
  matchPrefs?: {
    city?: string;
    lat?: number;
    lng?: number;
    maxDistanceKm?: number;
    strictCity?: boolean;
  },
) {
  const name = cleanText(rawName);
  if (!name) {
    send(client, { type: "error", text: "Isim bos olamaz." });
    return;
  }

  const validationError = getNameValidationError(name);
  if (validationError) {
    send(client, { type: "error", text: validationError });
    return;
  }

  if (isNameTaken(name, client.id)) {
    send(client, {
      type: "error",
      text: "Bu isim zaten sistemde online. Lütfen başka bir isim seç.",
    });
    return;
  }

  const auth = await verifyMatchAuth(client, userId, authToken);
  if (!auth) return;

  if (isReservedAtaName(name)) {
    if (!isValidAtaCode(accessCode)) {
      send(client, {
        type: "error",
        text: "Ata ismi rezerve. Bu isim sadece ozel kodla kullanilir.",
      });
      return;
    }

    client.name = "Ata";
    client.userId = auth.uid;
    client.normalizedName = "ata";
    client.isAtaOwner = true;
    if (profilePic !== undefined) {
      client.profilePic = profilePic;
    }
    client.city = normalizeCity(matchPrefs?.city);
    client.lat = toFiniteNumber(matchPrefs?.lat);
    client.lng = toFiniteNumber(matchPrefs?.lng);
    client.maxDistanceKm = Math.max(
      1,
      Math.floor(toFiniteNumber(matchPrefs?.maxDistanceKm) ?? 300),
    );
    client.strictCity = Boolean(matchPrefs?.strictCity);
    releasePartner(
      client,
      "Eslesmen yeni bir eslesme ariyor. Seni tekrar kuyruga aldik.",
    );
    client.roomId = undefined;
    client.matchedWith = undefined;
    removeFromQueue(client.id);

    const waitingCisem = findCisemWaitingForAta();
    if (waitingCisem) {
      matchCisemWithAta(waitingCisem, client);
      return;
    }

    send(client, { type: "waiting", text: "Cisem bekleniyor." });
    broadcastOnlineUsersToAtaOwners();
    return;
  }

  client.name = name;
  client.userId = auth.uid;
  client.normalizedName = normalizeName(name);
  client.isAtaOwner = false;
  if (profilePic !== undefined) {
    client.profilePic = profilePic;
  }
  client.city = normalizeCity(matchPrefs?.city);
  client.lat = toFiniteNumber(matchPrefs?.lat);
  client.lng = toFiniteNumber(matchPrefs?.lng);
  client.maxDistanceKm = Math.max(
    1,
    Math.floor(toFiniteNumber(matchPrefs?.maxDistanceKm) ?? 300),
  );
  client.strictCity = Boolean(matchPrefs?.strictCity);
  releasePartner(
    client,
    "Eslesmen yeni bir eslesme ariyor. Seni tekrar kuyruga aldik.",
  );
  client.roomId = undefined;
  client.matchedWith = undefined;
  removeFromQueue(client.id);

  if (isCisem(name)) {
    const ataOwner = findAvailableAtaOwner();
    if (ataOwner) {
      matchCisemWithAta(client, ataOwner);
      return;
    }

    client.roomId = `ata:${client.id}`;
    client.matchedWith = "ata-bot";
    send(client, {
      type: "matched",
      roomId: client.roomId,
      special: true,
      partner: {
        name: "Ata",
        userId: undefined,
        initial: "A",
        compatibility: "100%",
        bot: true,
      },
      text: "Ata ile eslestin.",
    });
    broadcastOnlineUsersToAtaOwners();
    return;
  }

  enqueueForRealMatch(client);
}

export async function handleChat(client: Client, rawText: string) {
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

  if (client.matchedWith === "ata-bot") {
    setTimeout(() => {
      send(client, {
        type: "message",
        roomId: client.roomId,
        message: {
          id: crypto.randomUUID(),
          from: "ata-bot",
          name: "Ata",
          text: "Ata burada. Bu eslesme sadece Cisem icin acildi.",
          sentAt: new Date().toISOString(),
          reactions: {},
        },
      });
    }, 450);
    return;
  }

  const partner = clients.get(client.matchedWith);
  if (partner) send(partner, payload);
}

export function handleTyping(client: Client, active: boolean) {
  if (!client.matchedWith || client.matchedWith === "ata-bot") return;

  const partner = clients.get(client.matchedWith);
  if (!partner) return;

  send(partner, {
    type: "typing",
    active,
    name: client.name,
  });
}

export function handleReact(client: Client, messageId: string, emoji: string) {
  if (!client.matchedWith || client.matchedWith === "ata-bot") return;

  const partner = clients.get(client.matchedWith);
  if (!partner) return;

  send(partner, {
    type: "reaction",
    messageId,
    emoji,
    from: client.id,
  });
}

export function handleRematch(client: Client) {
  const previousPartnerId = client.matchedWith;
  const partner =
    previousPartnerId && previousPartnerId !== "ata-bot"
      ? clients.get(previousPartnerId)
      : undefined;

  if (partner) {
    partner.avoidNextMatchWith = client.id;
  }
  if (previousPartnerId && previousPartnerId !== "ata-bot") {
    client.avoidNextMatchWith = previousPartnerId;
  }

  releasePartner(
    client,
    "Eslesmen yeni bir eslesme ariyor. Seni tekrar kuyruga aldik.",
  );
  client.roomId = undefined;
  client.matchedWith = undefined;
  removeFromQueue(client.id);

  if (client.isAtaOwner) {
    const waitingCisem = findCisemWaitingForAta();
    if (waitingCisem) {
      matchCisemWithAta(waitingCisem, client);
      return;
    }

    send(client, { type: "waiting", text: "Cisem bekleniyor." });
    broadcastOnlineUsersToAtaOwners();
    return;
  }

  if (isCisem(client.name)) {
    void handleJoin(client, client.name);
    return;
  }

  enqueueForRealMatch(client);
}

export function disconnect(client: Client) {
  decrementWsIp(client.ip);
  removeFromQueue(client.id);
  clients.delete(client.id);

  if (!client.channels.has("match")) return;

  releasePartner(client, "Eslesmen ayrildi. Yeni eslesme icin tekrar kuyruga alindin.");
  broadcastOnlineUsersToAtaOwners();
}
