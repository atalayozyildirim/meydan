import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { isAdminAuth } from "../../../lib/admin/adminAuth";
import { writeAuditLog } from "../../../lib/admin/auditLog";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import {
  checkFingerprintLimit,
  checkRateLimit,
  getClientIp,
  rejectCrossSiteMutation,
  rejectSuspiciousRequest,
} from "../../../lib/security";
import { cleanPlainText } from "../../../lib/security/xss";
import { verifyAuthToken } from "../../../lib/server/serverAuth";

const GIVEAWAY_ENTRY_RESPONSE_LIMIT = 200;
const GIVEAWAY_ENTRY_WRITE_LIMIT = 50000;

function cleanText(value: unknown, maxLength = 160) {
  return cleanPlainText(value, maxLength);
}

function cleanPlatform(value: unknown) {
  const platform = cleanText(value, 24).toLowerCase();
  return platform === "twitch" ? "twitch" : "kick";
}

function serializeDoc(doc: Record<string, unknown>) {
  return {
    ...doc,
    id: doc._id?.toString(),
    _id: undefined,
    createdAt:
      doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    updatedAt:
      doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
    drawnAt: doc.drawnAt instanceof Date ? doc.drawnAt.toISOString() : doc.drawnAt,
    confirmationExpiresAt:
      doc.confirmationExpiresAt instanceof Date
        ? doc.confirmationExpiresAt.toISOString()
        : doc.confirmationExpiresAt,
  };
}

function getEntries(doc: Record<string, unknown>) {
  return Array.isArray(doc.entries)
    ? (doc.entries as Array<{
        viewerName?: string;
        viewerKey?: string;
        joinedAt?: string;
      }>)
    : [];
}

function serializeEntry(entry: { viewerName?: string; joinedAt?: string }) {
  return {
    viewerName: cleanText(entry.viewerName, 80),
    joinedAt: entry.joinedAt,
  };
}

function serializeGiveaway(doc: Record<string, unknown>) {
  const entries = getEntries(doc);
  const total = Math.max(entries.length, Math.floor(Number(doc.entriesTotal ?? 0)));
  const visibleEntries = entries
    .slice(0, GIVEAWAY_ENTRY_RESPONSE_LIMIT)
    .map(serializeEntry);
  const winner =
    doc.winner && typeof doc.winner === "object"
      ? serializeEntry(doc.winner as { viewerName?: string; joinedAt?: string })
      : doc.winner;
  return {
    ...serializeDoc(doc),
    entries: visibleEntries,
    winner,
    entriesTotal: total,
    entriesVisible: visibleEntries.length,
    entriesLimited: visibleEntries.length < total,
  };
}

async function requireCreatorAccess(request: Request, creatorId: string) {
  const auth = await verifyAuthToken(request);
  if (!auth.ok) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: auth.error }, { status: auth.status }),
    };
  }
  if (auth.uid !== creatorId && !(await isAdminAuth(auth))) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Çekiliş için creator yetkisi gerekli." },
        { status: 403 },
      ),
    };
  }
  return { ok: true as const, uid: auth.uid };
}

export async function GET(request: Request) {
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Çekiliş için veritabanı bağlantısı gerekli." },
      { status: 503 },
    );
  }

  const creatorId = cleanText(new URL(request.url).searchParams.get("creatorId"), 160);
  const platform = cleanPlatform(new URL(request.url).searchParams.get("platform"));
  if (!creatorId) {
    return NextResponse.json({ error: "Yayıncı kimliği bulunamadı." }, { status: 400 });
  }
  const access = await requireCreatorAccess(request, creatorId);
  if (!access.ok) return access.response;
  const rateLimited = checkRateLimit({
    key: `giveaway:create:${creatorId}:${getClientIp(request)}`,
    limit: 8,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const db = await getMongoDb();
  const giveaways = await db
    .collection("studio_giveaways")
    .aggregate([
      { $match: { creatorId, platform } },
      { $sort: { createdAt: -1 } },
      { $limit: 10 },
      {
        $set: {
          entriesTotal: { $size: { $ifNull: ["$entries", []] } },
          entries: {
            $slice: [{ $ifNull: ["$entries", []] }, GIVEAWAY_ENTRY_RESPONSE_LIMIT],
          },
        },
      },
    ])
    .toArray();

  return NextResponse.json({ giveaways: giveaways.map(serializeGiveaway) });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const crossSite = rejectCrossSiteMutation(request);
  if (crossSite) return crossSite;
  const blocked = rejectSuspiciousRequest(request, body);
  if (blocked) return blocked;

  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Çekiliş için veritabanı bağlantısı gerekli." },
      { status: 503 },
    );
  }

  const creatorId = cleanText(body?.creatorId, 160);
  const platform = cleanPlatform(body?.platform);
  const title = cleanText(body?.title, 120) || "Canlı yayın çekilişi";
  const keyword = cleanText(body?.keyword, 40).replace(/^!+/, "") || "cekilis";
  const entries = Array.isArray(body?.entries)
    ? body.entries
        .map((item) => {
          const row = item as Record<string, unknown>;
          const viewerName = cleanText(row.viewerName, 80);
          if (!viewerName) return null;
          return {
            viewerName,
            viewerKey: viewerName.toLocaleLowerCase("tr-TR"),
            joinedAt: new Date().toISOString(),
          };
        })
        .filter(Boolean)
    : [];

  if (!creatorId) {
    return NextResponse.json({ error: "Yayıncı kimliği gerekli." }, { status: 400 });
  }
  const access = await requireCreatorAccess(request, creatorId);
  if (!access.ok) return access.response;

  const db = await getMongoDb();
  const now = new Date();

  await db
    .collection("studio_giveaways")
    .updateMany(
      { creatorId, platform, status: "open" },
      { $set: { status: "closed", updatedAt: now } },
    );

  const deduped = Array.from(
    new Map(
      (
        entries as Array<{
          viewerName: string;
          viewerKey: string;
          joinedAt: string;
        }>
      ).map((item) => [item.viewerName.toLowerCase(), item]),
    ).values(),
  ).slice(0, GIVEAWAY_ENTRY_WRITE_LIMIT);

  const result = await db.collection("studio_giveaways").insertOne({
    creatorId,
    platform,
    title,
    keyword,
    status: "open",
    entries: deduped,
    winner: null,
    createdAt: now,
    updatedAt: now,
  });
  await writeAuditLog({
    action: "studio_giveaway.create",
    status: "success",
    actorId: access.uid,
    targetId: creatorId,
    request,
    metadata: { platform, keyword, entriesCount: deduped.length },
  });

  return NextResponse.json({
    ok: true,
    giveaway: serializeGiveaway({
      _id: result.insertedId,
      creatorId,
      platform,
      title,
      keyword,
      status: "open",
      entries: deduped,
      winner: null,
      createdAt: now,
      updatedAt: now,
    }),
  });
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const crossSite = rejectCrossSiteMutation(request);
  if (crossSite) return crossSite;
  const blocked = rejectSuspiciousRequest(request, body);
  if (blocked) return blocked;

  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Çekiliş için veritabanı bağlantısı gerekli." },
      { status: 503 },
    );
  }

  const id = cleanText(body?.id, 80);
  const action = cleanText(body?.action, 40);
  const viewerName = cleanText(body?.viewerName, 80);

  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Çekiliş bulunamadı." }, { status: 400 });
  }

  const db = await getMongoDb();
  const giveaways = db.collection("studio_giveaways");
  const current = await giveaways.findOne({ _id: new ObjectId(id) });
  if (!current) {
    return NextResponse.json({ error: "Çekiliş kaydı bulunamadı." }, { status: 404 });
  }
  const access = await requireCreatorAccess(request, cleanText(current.creatorId, 160));
  if (!access.ok) return access.response;
  const rateLimited = checkRateLimit({
    key: `giveaway:${action}:${access.uid}:${getClientIp(request)}`,
    limit: action === "add_entry" || action === "sync_entries" ? 30 : 16,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const now = new Date();
  const entries = Array.isArray(current.entries)
    ? (current.entries as Array<{
        viewerName: string;
        viewerKey?: string;
        joinedAt?: string;
      }>)
    : [];

  if (action === "add_entry" && viewerName) {
    const repeated = checkFingerprintLimit({
      scope: `giveaway-entry:${id}`,
      actor: access.uid,
      value: viewerName,
      limit: 4,
      windowMs: 60_000,
    });
    if (repeated) {
      await writeAuditLog({
        action: "studio_giveaway.entry_blocked",
        status: "blocked",
        actorId: access.uid,
        targetId: id,
        request,
        metadata: { viewerName, reason: repeated.reason },
      });
      return NextResponse.json(
        { error: "Cok hizli katilim ekleniyor." },
        { status: 429 },
      );
    }
    const viewerKey = viewerName.toLocaleLowerCase("tr-TR");
    if (
      entries.some(
        (item) =>
          (item.viewerKey || item.viewerName).toLocaleLowerCase("tr-TR") === viewerKey,
      )
    ) {
      return NextResponse.json({
        ok: true,
        giveaway: serializeGiveaway(current),
      });
    }
    if (entries.length >= GIVEAWAY_ENTRY_WRITE_LIMIT) {
      return NextResponse.json({
        ok: true,
        limited: true,
        giveaway: serializeGiveaway(current),
      });
    }
    entries.push({ viewerName, viewerKey, joinedAt: now.toISOString() });
    await giveaways.updateOne(
      { _id: new ObjectId(id) },
      { $set: { entries, updatedAt: now } },
    );
    await writeAuditLog({
      action: "studio_giveaway.entry_add",
      status: "success",
      actorId: access.uid,
      targetId: id,
      request,
      metadata: { viewerName, platform: current.platform },
    });
    const updated = await giveaways.findOne({ _id: new ObjectId(id) });
    return NextResponse.json({
      ok: true,
      giveaway: updated ? serializeGiveaway(updated) : null,
    });
  }

  if (action === "sync_entries" && Array.isArray(body?.entries)) {
    const merged = Array.isArray(body.entries)
      ? (body.entries as Array<{ viewerName?: string }>)
          .map((item) => cleanText(item.viewerName, 80))
          .filter(Boolean)
      : [];
    const next = Array.from(
      new Map(
        [
          ...entries,
          ...merged.map((name) => ({
            viewerName: name,
            viewerKey: name.toLocaleLowerCase("tr-TR"),
            joinedAt: now.toISOString(),
          })),
        ].map((item) => [
          (item.viewerKey || item.viewerName).toLocaleLowerCase("tr-TR"),
          item,
        ]),
      ).values(),
    ).slice(0, GIVEAWAY_ENTRY_WRITE_LIMIT);
    await giveaways.updateOne(
      { _id: new ObjectId(id) },
      { $set: { entries: next, updatedAt: now } },
    );
    await writeAuditLog({
      action: "studio_giveaway.entries_sync",
      status: "success",
      actorId: access.uid,
      targetId: id,
      request,
      metadata: { entriesCount: next.length, mergedCount: merged.length },
    });
    const updated = await giveaways.findOne({ _id: new ObjectId(id) });
    return NextResponse.json({
      ok: true,
      giveaway: updated ? serializeGiveaway(updated) : null,
    });
  }

  if (action === "draw") {
    if (entries.length === 0) {
      return NextResponse.json(
        { error: "Çekiliş için en az bir katılımcı gerekli." },
        { status: 400 },
      );
    }
    const excluded = Array.isArray(body?.excludedViewers)
      ? new Set(
          body.excludedViewers
            .map((item) =>
              cleanText(
                typeof item === "object" && item !== null
                  ? (item as Record<string, unknown>).viewerName
                  : item,
                80,
              ).toLocaleLowerCase("tr-TR"),
            )
            .filter(Boolean),
        )
      : new Set<string>();
    const drawableEntries = entries.filter(
      (entry) =>
        !excluded.has((entry.viewerKey || entry.viewerName).toLocaleLowerCase("tr-TR")),
    );
    if (drawableEntries.length === 0) {
      return NextResponse.json(
        { error: "Yeniden çekilecek katılımcı kalmadı." },
        { status: 400 },
      );
    }
    const winner = drawableEntries[Math.floor(Math.random() * drawableEntries.length)];
    await giveaways.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status: "pending_confirmation",
          winner,
          drawnAt: now,
          confirmationExpiresAt: new Date(now.getTime() + 10_000),
          updatedAt: now,
        },
      },
    );
    await writeAuditLog({
      action: "studio_giveaway.draw",
      status: "success",
      actorId: access.uid,
      targetId: id,
      request,
      metadata: { winner: winner.viewerName, entriesCount: entries.length },
    });
    const updated = await giveaways.findOne({ _id: new ObjectId(id) });
    return NextResponse.json({
      ok: true,
      giveaway: updated ? serializeGiveaway(updated) : null,
    });
  }

  if (action === "reset") {
    await giveaways.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status: "open",
          winner: null,
          drawnAt: null,
          confirmationExpiresAt: null,
          updatedAt: now,
        },
      },
    );
    await writeAuditLog({
      action: "studio_giveaway.reset",
      status: "success",
      actorId: access.uid,
      targetId: id,
      request,
      metadata: { previousWinner: current.winner },
    });
    const updated = await giveaways.findOne({ _id: new ObjectId(id) });
    return NextResponse.json({
      ok: true,
      giveaway: updated ? serializeGiveaway(updated) : null,
    });
  }

  if (action === "confirm_winner") {
    await giveaways.updateOne(
      { _id: new ObjectId(id), status: "pending_confirmation" },
      {
        $set: {
          status: "drawn",
          confirmationExpiresAt: null,
          updatedAt: now,
        },
      },
    );
    await writeAuditLog({
      action: "studio_giveaway.confirm_winner",
      status: "success",
      actorId: access.uid,
      targetId: id,
      request,
      metadata: { winner: current.winner },
    });
    const updated = await giveaways.findOne({ _id: new ObjectId(id) });
    return NextResponse.json({
      ok: true,
      giveaway: updated ? serializeGiveaway(updated) : null,
    });
  }

  return NextResponse.json({ error: "Geçersiz çekiliş işlemi." }, { status: 400 });
}
