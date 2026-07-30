import { NextResponse } from "next/server";
import { isAdminAuth } from "../../../lib/admin/adminAuth";
import { writeAuditLog } from "../../../lib/admin/auditLog";
import { cacheJson, deleteCacheByPrefix } from "../../../lib/cache/redis";
import {
  applyContentSafetyBan,
  evaluateContentSafetyWithModel,
} from "../../../lib/util/contentSafety";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../lib/security";
import {
  verifyAuthRequest,
  verifyAuthToken,
} from "../../../lib/server/serverAuth";
import { requireStudioAccess } from "../../../lib/studio/studioAccess";
import { normalizeCommunityId } from "../../../util/communities/communitySecurity";

import {
  COMMUNITY_AVATAR_URL_MAX_LENGTH,
  COMMUNITY_DESCRIPTION_MAX_LENGTH,
  COMMUNITY_NAME_MAX_LENGTH,
  cleanText,
  ensureCommunityBadge,
  findReservedCommunityBadgeConflict,
  isAllowedCommunityAvatarUrl,
  isBoostActive,
  joinCommunity,
  nextCommunityIdentity,
  serializeCommunity,
  sortCommunitiesForDiscovery,
  type CommunityDoc,
  type CommunityMemberDoc,
  type ProfileDoc,
} from "./communityRouteUtils";

export async function GET(request: Request) {
  if (!hasMongoConfig()) {
    return NextResponse.json({ configured: false, communities: [] });
  }

  const params = new URL(request.url).searchParams;
  const viewerId = cleanText(params.get("viewerId"), 160);
  const rawCommunityId = cleanText(params.get("communityId"), 120);
  const communityId = normalizeCommunityId(rawCommunityId);
  const creatorId = cleanText(params.get("creatorId"), 160);
  const filter = cleanText(params.get("filter"), 80);

  if (rawCommunityId && !communityId) {
    return NextResponse.json(
      { error: "Gecersiz topluluk parametresi." },
      { status: 400 },
    );
  }

  if (creatorId) {
    const db = await getMongoDb();
    const community = await db
      .collection<CommunityDoc>("communities")
      .findOne({ creatorId });
    if (!community) {
      return NextResponse.json({ configured: true, community: null });
    }
    const member = viewerId
      ? await db
          .collection<CommunityMemberDoc>("community_members")
          .findOne({ communityId: community.id, uid: viewerId })
      : null;
    const creatorProfile = await db
      .collection("profiles")
      .findOne(
        { uid: community.creatorId },
        { projection: { boostExpiresAt: 1, communityBoostExpiresAt: 1 } },
      );
    const boostedSet = new Set<string>(
      isBoostActive(
        creatorProfile?.communityBoostExpiresAt ?? creatorProfile?.boostExpiresAt,
      )
        ? [community.creatorId]
        : [],
    );
    return NextResponse.json({
      configured: true,
      community: serializeCommunity(
        community,
        new Set(member ? [community.id] : []),
        boostedSet,
      ),
    });
  }

  if (communityId) {
    const db = await getMongoDb();
    const community = await db
      .collection<CommunityDoc>("communities")
      .findOne({ id: communityId });
    if (!community) {
      return NextResponse.json({ error: "Topluluk bulunamadı." }, { status: 404 });
    }
    const member = viewerId
      ? await db
          .collection<CommunityMemberDoc>("community_members")
          .findOne({ communityId, uid: viewerId })
      : null;
    const joinedIds = new Set(member ? [communityId] : []);

    const creatorProfile = await db
      .collection("profiles")
      .findOne(
        { uid: community.creatorId },
        { projection: { boostExpiresAt: 1, communityBoostExpiresAt: 1 } },
      );
    const boostedSet = new Set<string>(
      isBoostActive(
        creatorProfile?.communityBoostExpiresAt ?? creatorProfile?.boostExpiresAt,
      )
        ? [community.creatorId]
        : [],
    );

    return NextResponse.json({
      configured: true,
      community: {
        ...serializeCommunity(community, joinedIds, boostedSet),
        isModerator: false,
      },
    });
  }

  if (filter === "live-rail") {
    const db = await getMongoDb();
    const nowStr = new Date().toISOString();
    const boostedCreators = await db
      .collection("profiles")
      .find(
        {
          $or: [
            { communityBoostExpiresAt: { $gt: nowStr } },
            { boostExpiresAt: { $gt: nowStr } },
          ],
        },
        { projection: { uid: 1 } },
      )
      .toArray();
    const boostedCreatorIds = boostedCreators.map((p: any) => p.uid);
    const boostedSet = new Set(boostedCreatorIds);

    const allCommunities = await db
      .collection<CommunityDoc>("communities")
      .find({})
      .toArray();

    const combined = sortCommunitiesForDiscovery(allCommunities, boostedSet).slice(
      0,
      5,
    );

    const memberships = viewerId
      ? await db
          .collection<CommunityMemberDoc>("community_members")
          .find({ uid: viewerId }, { projection: { communityId: 1 } })
          .toArray()
      : [];
    const joinedIds = new Set(memberships.map((item) => item.communityId));

    return NextResponse.json({
      configured: true,
      communities: combined.map((community) =>
        serializeCommunity(community, joinedIds, boostedSet),
      ),
    });
  }

  const payload = await cacheJson(
    `communities:list:${viewerId || "public"}`,
    30,
    async () => {
      const db = await getMongoDb();
      const nowStr = new Date().toISOString();
      const boostedCreators = await db
        .collection("profiles")
        .find(
          {
            $or: [
              { communityBoostExpiresAt: { $gt: nowStr } },
              { boostExpiresAt: { $gt: nowStr } },
            ],
          },
          { projection: { uid: 1 } },
        )
        .toArray();
      const boostedCreatorIds = new Set(boostedCreators.map((p: any) => p.uid));

      const [communities, memberships] = await Promise.all([
        db.collection<CommunityDoc>("communities").find({}).toArray(),
        viewerId
          ? db
              .collection<CommunityMemberDoc>("community_members")
              .find({ uid: viewerId }, { projection: { communityId: 1 } })
              .toArray()
          : Promise.resolve([] as CommunityMemberDoc[]),
      ]);
      const joinedIds = new Set(memberships.map((item) => item.communityId));
      return {
        configured: true,
        communities: sortCommunitiesForDiscovery(communities, boostedCreatorIds)
          .slice(0, 16)
          .map((community) =>
            serializeCommunity(community, joinedIds, boostedCreatorIds),
          ),
      };
    },
  );
  return NextResponse.json(payload);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Topluluk icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const creatorId = cleanText(body?.creatorId, 160);
  const name = cleanText(body?.name, 200);
  const description = cleanText(body?.description, COMMUNITY_DESCRIPTION_MAX_LENGTH);
  const avatarUrl = cleanText(body?.avatarUrl, COMMUNITY_AVATAR_URL_MAX_LENGTH);
  if (avatarUrl && !isAllowedCommunityAvatarUrl(avatarUrl)) {
    return NextResponse.json(
      { error: "Topluluk fotografi gecerli bir yukleme URL'i olmali." },
      { status: 400 },
    );
  }

  if (!creatorId || name.length < 3 || name.length > COMMUNITY_NAME_MAX_LENGTH) {
    return NextResponse.json(
      {
        error: `Topluluk adı en az 3, en fazla ${COMMUNITY_NAME_MAX_LENGTH} karakter olmalıdır.`,
      },
      { status: 400 },
    );
  }
  const access = await requireStudioAccess(request, creatorId, {
    allowModerator: false,
  });
  if (!access.ok) return access.response;

  const rateLimited = checkRateLimit({
    key: `community:create:${creatorId}:${getClientIp(request)}`,
    limit: 8,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const db = await getMongoDb();
  // Topluluk adı ve açıklaması oluşturulmadan önce Web AI güvenlik modeline gider.
  // Uygunsuzsa topluluk kaydı hiç açılmaz; ağır ihlalde kullanıcı banlanır.
  const safetyDecision = await evaluateContentSafetyWithModel({
    scope: "community-create",
    actorId: access.uid,
    textParts: [
      { label: "Topluluk adı", text: name },
      { label: "Topluluk açıklaması", text: description },
    ],
  });
  if (!safetyDecision.ok) {
    if (safetyDecision.action === "ban") {
      await applyContentSafetyBan({
        db,
        actorId: access.uid,
        decision: safetyDecision,
        scope: "community-create",
        request,
      });
    }
    return NextResponse.json(
      { error: safetyDecision.message },
      { status: safetyDecision.action === "ban" ? 403 : 400 },
    );
  }

  // Check if creator already has a community
  const existingCommunity = await db
    .collection<CommunityDoc>("communities")
    .findOne({ creatorId }, { projection: { _id: 1 } });
  if (existingCommunity) {
    return NextResponse.json(
      {
        error:
          "Zaten bir topluluğunuz bulunuyor. Birden fazla topluluk oluşturamazsınız.",
      },
      { status: 400 },
    );
  }

  const creatorProfile = await db
    .collection<ProfileDoc>("profiles")
    .findOne({ uid: creatorId }, { projection: { displayName: 1 } });
  const badgeConflict = await findReservedCommunityBadgeConflict(name);
  if (badgeConflict) {
    return NextResponse.json(
      {
        error: `"${badgeConflict}" zaten bir rozet adı. Topluluk adın rozetlerle aynı olamaz.`,
      },
      { status: 400 },
    );
  }
  const now = new Date();
  const identity = await nextCommunityIdentity(name);
  const community: CommunityDoc = {
    id: identity.id,
    name,
    avatarUrl: avatarUrl || undefined,
    description: description || undefined,
    creatorId,
    creatorName:
      cleanText(creatorProfile?.displayName, 120) ||
      cleanText(access.creatorProfile?.displayName, 120) ||
      "Creator",
    badgeId: identity.badgeId,
    memberCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await ensureCommunityBadge({
    badgeId: community.badgeId,
    name: identity.badgeName,
    createdBy: access.uid,
    now,
  });
  await db.collection<CommunityDoc>("communities").insertOne(community);
  await joinCommunity({
    community,
    uid: creatorId,
    displayName: community.creatorName,
  });
  await Promise.all([
    deleteCacheByPrefix("communities:"),
    deleteCacheByPrefix(`profiles:uid:${creatorId}`),
    deleteCacheByPrefix(`profiles:v2:uid:${creatorId}`),
    deleteCacheByPrefix(`profiles:v3:uid:${creatorId}`),
    deleteCacheByPrefix(`profiles:graphql:${creatorId}:`),
    deleteCacheByPrefix("badges:"),
    deleteCacheByPrefix("feed:"),
  ]);

  const saved = await db
    .collection<CommunityDoc>("communities")
    .findOne({ id: community.id });
  return NextResponse.json({
    configured: true,
    community: serializeCommunity(saved ?? community, new Set([community.id])),
  });
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Topluluk icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const uid = cleanText(body?.uid, 160);
  const rawCommunityId = cleanText(body?.communityId, 120);
  const communityId = normalizeCommunityId(rawCommunityId);
  if (!uid || !communityId) {
    return NextResponse.json(
      { error: "Topluluk ve kullanici gerekli." },
      { status: 400 },
    );
  }
  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const rateLimited = checkRateLimit({
    key: `community:${cleanText(body?.action, 40) || "join"}:${uid}:${getClientIp(request)}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const db = await getMongoDb();
  const community = await db
    .collection<CommunityDoc>("communities")
    .findOne({ id: communityId });
  if (!community) {
    return NextResponse.json({ error: "Topluluk bulunamadi." }, { status: 404 });
  }

  const action = cleanText(body?.action, 40);
  if (action === "update") {
    if (community.creatorId !== uid) {
      return NextResponse.json(
        {
          error: "Topluluk fotografini sadece topluluk sahibi guncelleyebilir.",
        },
        { status: 403 },
      );
    }
    const avatarUrl = cleanText(body?.avatarUrl, COMMUNITY_AVATAR_URL_MAX_LENGTH);
    if (!avatarUrl) {
      return NextResponse.json(
        { error: "Topluluk fotografi gerekli." },
        { status: 400 },
      );
    }
    if (!isAllowedCommunityAvatarUrl(avatarUrl)) {
      return NextResponse.json(
        { error: "Topluluk fotografi gecerli bir yukleme URL'i olmali." },
        { status: 400 },
      );
    }

    await db
      .collection<CommunityDoc>("communities")
      .updateOne({ id: community.id }, { $set: { avatarUrl, updatedAt: new Date() } });
    await Promise.all([
      deleteCacheByPrefix("communities:"),
      deleteCacheByPrefix("feed:"),
    ]);
    const saved = await db
      .collection<CommunityDoc>("communities")
      .findOne({ id: community.id });
    const creatorProfile = await db
      .collection("profiles")
      .findOne(
        { uid: community.creatorId },
        { projection: { boostExpiresAt: 1, communityBoostExpiresAt: 1 } },
      );
    const boostedSet = new Set<string>(
      isBoostActive(
        creatorProfile?.communityBoostExpiresAt ?? creatorProfile?.boostExpiresAt,
      )
        ? [community.creatorId]
        : [],
    );
    return NextResponse.json({
      ok: true,
      community: serializeCommunity(
        saved ?? community,
        new Set([community.id]),
        boostedSet,
      ),
    });
  }

  const profile = await db
    .collection<ProfileDoc>("profiles")
    .findOne({ uid }, { projection: { displayName: 1 } });
  await joinCommunity({
    community,
    uid,
    displayName: cleanText(profile?.displayName, 120),
  });
  await Promise.all([
    deleteCacheByPrefix("communities:"),
    deleteCacheByPrefix(`profiles:uid:${uid}`),
    deleteCacheByPrefix(`profiles:v2:uid:${uid}`),
    deleteCacheByPrefix(`profiles:v3:uid:${uid}`),
    deleteCacheByPrefix(`profiles:graphql:${uid}:`),
    deleteCacheByPrefix("feed:"),
  ]);

  const saved = await db
    .collection<CommunityDoc>("communities")
    .findOne({ id: community.id });
  return NextResponse.json({
    ok: true,
    community: serializeCommunity(saved ?? community, new Set([community.id])),
  });
}

export async function DELETE(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Topluluk icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const uid = cleanText(body?.uid, 160);
  const rawCommunityId = cleanText(body?.communityId, 120);
  const communityId = normalizeCommunityId(rawCommunityId);
  if (!uid || !communityId) {
    return NextResponse.json(
      { error: "Topluluk ve kullanici gerekli." },
      { status: 400 },
    );
  }

  const auth = await verifyAuthToken(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.uid !== uid) {
    return NextResponse.json(
      { error: "Bu islem farkli kullanici icin yapilamaz." },
      { status: 403 },
    );
  }

  const rateLimited = checkRateLimit({
    key: `community:delete:${uid}:${getClientIp(request)}`,
    limit: 8,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const db = await getMongoDb();
  const community = await db
    .collection<CommunityDoc>("communities")
    .findOne({ id: communityId });
  if (!community) {
    return NextResponse.json({ error: "Topluluk bulunamadi." }, { status: 404 });
  }

  const isAdmin = await isAdminAuth(auth);
  if (!isAdmin && community.creatorId !== uid) {
    return NextResponse.json(
      { error: "Topluluğu sadece sahibi veya admin silebilir." },
      { status: 403 },
    );
  }

  const now = new Date();
  await Promise.all([
    db.collection<CommunityDoc>("communities").deleteOne({ id: community.id }),
    db
      .collection<CommunityMemberDoc>("community_members")
      .deleteMany({ communityId: community.id }),
    db.collection("feed_posts").deleteMany({ communityId: community.id }),
    db.collection("badges").deleteOne({ id: community.badgeId }),
    db.collection("profiles").updateMany({ badges: community.badgeId }, {
      $pull: { badges: community.badgeId },
      $set: { updatedAt: now },
    } as any),
    db
      .collection("profiles")
      .updateMany(
        { badge: community.badgeId },
        { $unset: { badge: "" }, $set: { updatedAt: now } },
      ),
  ]);

  await writeAuditLog({
    action: "community.delete",
    status: "success",
    actorId: uid,
    targetId: community.id,
    request,
    metadata: {
      creatorId: community.creatorId,
      admin: isAdmin,
      badgeId: community.badgeId,
    },
  });

  await Promise.all([
    deleteCacheByPrefix("communities:"),
    deleteCacheByPrefix("badges:"),
    deleteCacheByPrefix("feed:"),
    deleteCacheByPrefix(`profiles:uid:${community.creatorId}`),
    deleteCacheByPrefix(`profiles:v2:uid:${community.creatorId}`),
    deleteCacheByPrefix(`profiles:v3:uid:${community.creatorId}`),
    deleteCacheByPrefix(`profiles:graphql:${community.creatorId}:`),
  ]);

  return NextResponse.json({ ok: true });
}
