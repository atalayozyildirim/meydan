import { NextResponse } from "next/server";
import { writeAuditLog } from "../../../lib/admin/auditLog";
import { deleteCacheByPrefix } from "../../../lib/cache/redis";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import {
  checkRateLimit,
  getClientIp,
  rejectCrossSiteMutation,
  rejectSuspiciousRequest,
} from "../../../lib/security";
import { cleanPlainText } from "../../../lib/security/xss";
import {
  cleanCreatorId,
  requireStudioAccess,
  serializeStudioModerator,
  type CreatorModerator,
  type StudioModeratorFor,
} from "../../../lib/studio/studioAccess";

type StudioProfileDoc = {
  uid: string;
  email?: string;
  displayName?: string;
  username?: string;
  photoURL?: string;
  isBanned?: boolean;
  creatorModerators?: CreatorModerator[];
  studioModeratorFor?: StudioModeratorFor[];
  updatedAt?: Date;
};

const MAX_CREATOR_MODERATORS = 30;

function cleanText(value: unknown, maxLength = 160) {
  return cleanPlainText(value, maxLength);
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function cleanUsername(value: string) {
  return value
    .replace(/^@+/, "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 40);
}

function cleanLookupLabel(value: string) {
  return value.replace(/^@+/, "").trim();
}

function exactTextQuery(value: string) {
  return { $regex: `^${escapeRegex(value)}$`, $options: "i" };
}

async function resolveModeratorCandidate(raw: unknown) {
  const value = cleanText(raw, 160);
  if (!value) return null;
  const label = cleanLookupLabel(value);
  const username = cleanUsername(label);
  const db = await getMongoDb();
  const query =
    value.includes("@") && !value.startsWith("@")
      ? { email: value.toLocaleLowerCase("tr-TR") }
      : {
          $or: [
            { uid: value },
            ...(label && label !== value ? [{ uid: label }] : []),
            ...(username
              ? [
                  { username },
                  { username: exactTextQuery(username) },
                  { username: exactTextQuery(`@${username}`) },
                  { "creatorLinks.kickUsername": exactTextQuery(username) },
                  { "creatorLinks.twitchUsername": exactTextQuery(username) },
                ]
              : []),
            ...(label
              ? [
                  { username: exactTextQuery(label) },
                  { email: label.toLocaleLowerCase("tr-TR") },
                ]
              : []),
            { displayName: exactTextQuery(value) },
            ...(label && label !== value
              ? [{ displayName: exactTextQuery(label) }]
              : []),
          ],
        };
  return db.collection<StudioProfileDoc>("profiles").findOne(query, {
    projection: {
      uid: 1,
      displayName: 1,
      username: 1,
      photoURL: 1,
      isBanned: 1,
    },
  });
}

export async function GET(request: Request) {
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Moderatör yetkileri için MongoDB gerekli." },
      { status: 503 },
    );
  }

  const params = new URL(request.url).searchParams;
  const creatorId = cleanCreatorId(params.get("creatorId"));
  const lookup = cleanText(params.get("lookup"), 160);
  const access = await requireStudioAccess(
    request,
    creatorId,
    lookup ? { manageModerators: true } : undefined,
  );
  if (!access.ok) return access.response;

  if (lookup) {
    const rateLimited = checkRateLimit({
      key: `studio-moderators:lookup:${access.uid}:${getClientIp(request)}`,
      limit: 30,
      windowMs: 60_000,
    });
    if (rateLimited) return rateLimited;

    const candidate = await resolveModeratorCandidate(lookup);
    if (!candidate?.uid || candidate.isBanned || candidate.uid === creatorId) {
      return NextResponse.json({ candidate: null }, { status: 404 });
    }

    return NextResponse.json({
      candidate: serializeStudioModerator({
        uid: candidate.uid,
        displayName: candidate.displayName,
        username: candidate.username,
        photoURL: candidate.photoURL,
      }),
    });
  }

  return NextResponse.json({
    moderators: (access.creatorProfile?.creatorModerators ?? []).map(
      serializeStudioModerator,
    ),
    canManage: access.isOwner || access.isAdmin,
  });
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
      { error: "Moderatör yetkileri için MongoDB gerekli." },
      { status: 503 },
    );
  }

  const creatorId = cleanCreatorId(body?.creatorId);
  const access = await requireStudioAccess(request, creatorId, {
    manageModerators: true,
  });
  if (!access.ok) return access.response;
  const rateLimited = checkRateLimit({
    key: `studio-moderators:add:${access.uid}:${getClientIp(request)}`,
    limit: 12,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const moderator = await resolveModeratorCandidate(body?.moderator);
  if (!moderator?.uid) {
    return NextResponse.json(
      { error: "Kullanıcı bulunamadı. UID veya @kullanıcı adı gir." },
      { status: 404 },
    );
  }
  if (moderator.isBanned) {
    return NextResponse.json(
      { error: "Banlı kullanıcı moderatör yapılamaz." },
      { status: 403 },
    );
  }
  if (moderator.uid === creatorId) {
    return NextResponse.json(
      { error: "Creator kendi kanalında zaten tam yetkili." },
      { status: 400 },
    );
  }

  const db = await getMongoDb();
  const currentCreator = await db
    .collection<StudioProfileDoc>("profiles")
    .findOne({ uid: creatorId }, { projection: { creatorModerators: 1 } });
  const existingModerators = currentCreator?.creatorModerators ?? [];
  if (
    existingModerators.length >= MAX_CREATOR_MODERATORS &&
    !existingModerators.some((item) => item.uid === moderator.uid)
  ) {
    return NextResponse.json(
      {
        error: `En fazla ${MAX_CREATOR_MODERATORS} yayın moderatörü eklenebilir.`,
      },
      { status: 429 },
    );
  }
  const now = new Date();
  const creatorName = cleanText(access.creatorProfile?.displayName, 120) || "Creator";
  const moderatorDoc: CreatorModerator = {
    uid: moderator.uid,
    displayName: cleanText(moderator.displayName, 120),
    username: cleanText(moderator.username, 40),
    photoURL: cleanText(moderator.photoURL, 600),
    addedBy: access.uid,
    addedAt: now,
  };

  // Creator listesi yetkinin ana kaynağı; moderator profiline yazılan ters bağlantı sadece hızlı UI keşfi için.
  const profiles = db.collection<StudioProfileDoc>("profiles");
  await profiles.updateOne(
    { uid: creatorId },
    {
      $pull: { creatorModerators: { uid: moderator.uid } },
      $set: { updatedAt: now },
    },
  );
  await profiles.updateOne(
    { uid: creatorId },
    {
      $push: { creatorModerators: moderatorDoc },
      $set: { updatedAt: now },
    },
  );
  await profiles.updateOne(
    { uid: moderator.uid },
    {
      $pull: { studioModeratorFor: { creatorId } },
      $set: { updatedAt: now },
    },
  );
  await profiles.updateOne(
    { uid: moderator.uid },
    {
      $push: {
        studioModeratorFor: {
          creatorId,
          creatorName,
          addedBy: access.uid,
          addedAt: now,
        },
      },
      $set: { updatedAt: now },
    },
  );

  await Promise.all([
    deleteCacheByPrefix(`profiles:uid:${creatorId}`),
    deleteCacheByPrefix(`profiles:uid:${moderator.uid}`),
    deleteCacheByPrefix(`creator:${creatorId}:`),
  ]);
  await writeAuditLog({
    action: "studio_moderator.add",
    status: "success",
    actorId: access.uid,
    targetId: creatorId,
    request,
    metadata: { moderatorUid: moderator.uid },
  });

  return NextResponse.json({
    ok: true,
    moderator: serializeStudioModerator(moderatorDoc),
  });
}

export async function DELETE(request: Request) {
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
      { error: "Moderatör yetkileri için MongoDB gerekli." },
      { status: 503 },
    );
  }

  const creatorId = cleanCreatorId(body?.creatorId);
  const moderatorUid = cleanText(body?.uid, 160);
  const access = await requireStudioAccess(request, creatorId, {
    manageModerators: true,
  });
  if (!access.ok) return access.response;
  if (!moderatorUid) {
    return NextResponse.json(
      { error: "Silinecek moderatör gerekli." },
      { status: 400 },
    );
  }

  const db = await getMongoDb();
  const now = new Date();
  await Promise.all([
    db.collection<StudioProfileDoc>("profiles").updateOne(
      { uid: creatorId },
      {
        $pull: { creatorModerators: { uid: moderatorUid } },
        $set: { updatedAt: now },
      },
    ),
    db.collection<StudioProfileDoc>("profiles").updateOne(
      { uid: moderatorUid },
      {
        $pull: { studioModeratorFor: { creatorId } },
        $set: { updatedAt: now },
      },
    ),
  ]);
  await Promise.all([
    deleteCacheByPrefix(`profiles:uid:${creatorId}`),
    deleteCacheByPrefix(`profiles:uid:${moderatorUid}`),
    deleteCacheByPrefix(`creator:${creatorId}:`),
  ]);
  await writeAuditLog({
    action: "studio_moderator.remove",
    status: "success",
    actorId: access.uid,
    targetId: creatorId,
    request,
    metadata: { moderatorUid },
  });

  return NextResponse.json({ ok: true });
}
