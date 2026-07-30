import type { Filter } from "mongodb";
import { NextResponse } from "next/server";
import { requireOwnerAdmin } from "../../../lib/admin/adminAuth";
import {
  isOwnerAdminEmail,
  stripReservedAdminBadges,
} from "../../../lib/admin/adminPolicy";
import { deleteLocalAuthAccount } from "../../../lib/auth/localAuthServer";
import { writeAuditLog } from "../../../lib/admin/auditLog";
import { cacheJson, deleteCacheByPrefix } from "../../../lib/cache/redis";
import { repairProfileCreatorLinks } from "../../../lib/creator/creatorLinksRepair";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import { resolveEarnedBadgeIds } from "../../../lib/profile/profileBadges";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../lib/security";
import { verifyAuthToken } from "../../../lib/server/serverAuth";
import { createWalletId } from "../../../lib/wallet/walletIds";

import {
  cleanBadges,
  cleanPatch,
  cleanPhoneNumber,
  cleanSocialLinks,
  cleanText,
  cleanUsername,
  deleteUserOwnedDocuments,
  enforceOwnerAdminPatch,
  getCachedProfilePayload,
  isTransientMongoError,
  localProfiles,
  profilePayloadCache,
  scrubUserFromSharedDocuments,
  serializeAdminProfile,
  serializeProfile,
  setCachedProfilePayload,
  type SocialProfile,
  wantsAdminGrant,
} from "./profileRouteUtils";

const DEFAULT_APPLICATION_BADGE_IDS = ["alevi"];

async function loadApplicationBadgeIds() {
  if (!hasMongoConfig()) return DEFAULT_APPLICATION_BADGE_IDS;
  const db = await getMongoDb();
  const doc = await db
    .collection<{ _id: string; applicationBadgeIds?: string[] }>("app_config")
    .findOne({ _id: "public-feed" }, { projection: { applicationBadgeIds: 1 } })
    .catch(() => null);
  const ids = Array.isArray(doc?.applicationBadgeIds)
    ? doc.applicationBadgeIds
        .map((item) => cleanText(item, 80))
        .filter((item) => item && item !== "admin")
    : [];
  return ids.length ? Array.from(new Set(ids)) : DEFAULT_APPLICATION_BADGE_IDS;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const uid = params.get("uid") ?? "";
  const username = cleanUsername(params.get("username"));
  const adminList = params.get("admin") === "1";
  const freshProfile = params.get("fresh") === "1";
  const verificationFilter = cleanText(params.get("verification"), 24);
  if (adminList) {
    const admin = await requireOwnerAdmin(request);
    if (!admin.ok) return admin.response;

    const filter: Filter<SocialProfile> =
      verificationFilter === "pending"
        ? {
            verificationStatus: "pending",
            isVerifiedAlevi: { $ne: true },
            isBanned: { $ne: true },
          }
        : {};
    if (!hasMongoConfig()) {
      const profiles = Array.from(localProfiles.values()).filter((profile) =>
        verificationFilter === "pending"
          ? profile.verificationStatus === "pending" &&
            profile.isVerifiedAlevi !== true &&
            profile.isBanned !== true
          : true,
      );
      return NextResponse.json({
        configured: false,
        profiles: profiles.map(serializeAdminProfile),
      });
    }

    const payload = await cacheJson(
      `profiles:v3:admin:${verificationFilter || "all"}`,
      30,
      async () => {
        const db = await getMongoDb();
        const profiles = await db
          .collection<SocialProfile>("profiles")
          .find(filter)
          .sort({ updatedAt: -1 })
          .limit(500)
          .maxTimeMS(1800)
          .toArray();
        return {
          configured: true,
          profiles: profiles.map(serializeAdminProfile),
        };
      },
    );
    return NextResponse.json(payload);
  }

  if (username) {
    if (!hasMongoConfig()) {
      const profile =
        Array.from(localProfiles.values()).find((item) => item.username === username) ??
        null;
      return NextResponse.json({
        configured: false,
        profile: profile ? serializeProfile(profile) : null,
      });
    }

    const payload = await cacheJson(`profiles:username:${username}`, 60, async () => {
      const db = await getMongoDb();
      const profile = await db
        .collection<SocialProfile>("profiles")
        .findOne({ username }, { maxTimeMS: 1800 });
      return {
        configured: true,
        profile: profile ? serializeProfile(profile) : null,
      };
    });
    return NextResponse.json(payload);
  }

  if (!uid) {
    return NextResponse.json({ error: "Kullanici id gerekli." }, { status: 400 });
  }

  if (!hasMongoConfig()) {
    const profile = localProfiles.get(uid);
    return NextResponse.json({
      configured: false,
      profile: profile ? serializeProfile(profile) : null,
    });
  }

  async function buildProfilePayload() {
    const localCached = getCachedProfilePayload(uid);
    if (localCached) return localCached;

    const db = await getMongoDb();
    const profile = await db
      .collection<SocialProfile>("profiles")
      .findOne({ uid }, { maxTimeMS: 1800 });
    if (profile && (profile.role === "influencer" || profile.influencerApprovedAt)) {
      profile.creatorLinks = await repairProfileCreatorLinks(uid, profile.creatorLinks);
    }
    const badges = profile
      ? await resolveEarnedBadgeIds(db, uid, profile.badge, profile.badges)
      : [];
    const payload = {
      configured: true,
      profile: profile
        ? serializeProfile({
            ...profile,
            badge: badges[0] ?? profile.badge,
            badges,
          })
        : null,
    };
    setCachedProfilePayload(uid, payload);
    return payload;
  }

  let payload;
  try {
    payload = freshProfile
      ? await buildProfilePayload()
      : await cacheJson(`profiles:v3:uid:${uid}`, 60, buildProfilePayload);
  } catch (error) {
    if (isTransientMongoError(error)) {
      return NextResponse.json(
        {
          configured: false,
          profile: null,
          error: "Profil servisi gecici olarak yavas. Tekrar deneniyor.",
        },
        { status: 503 },
      );
    }
    throw error;
  }
  return NextResponse.json(payload);
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const uid = cleanText(body?.uid, 120);
  const displayName = cleanText(body?.displayName, 80);
  const rawUsername = cleanText(body?.username, 24).replace(/^@+/, "");
  const username = cleanUsername(body?.username);

  if (!uid || !displayName) {
    return NextResponse.json(
      { error: "Kullanici id ve profil adi gerekli." },
      { status: 400 },
    );
  }

  const rateLimited = checkRateLimit({
    key: `profile:${getClientIp(request)}:${uid}`,
    limit: 30,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const auth = await verifyAuthToken(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const isSelfUpdate = auth.uid === uid;
  const isOwnerAdminActor = isOwnerAdminEmail(auth.email);
  let isAdminActor = isOwnerAdminActor;
  if (!isAdminActor && hasMongoConfig()) {
    const db = await getMongoDb();
    const actorProfile = await db
      .collection<SocialProfile>("profiles")
      .findOne({ uid: auth.uid }, { projection: { role: 1, isAdmin: 1, isBanned: 1 } });
    isAdminActor = Boolean(
      actorProfile?.isBanned !== true &&
      (actorProfile?.isAdmin === true || actorProfile?.role === "admin"),
    );
  }
  if (!isSelfUpdate && !isAdminActor) {
    return NextResponse.json(
      { error: "Bu profili guncellemek icin yetki gerekli." },
      { status: 403 },
    );
  }

  const now = new Date();
  const patch = cleanPatch(body ?? {});
  if (isSelfUpdate) {
    patch.email = auth.email || patch.email;
  } else {
    delete patch.email;
  }
  if (!isAdminActor) {
    delete patch.badge;
    delete patch.badges;
    delete patch.role;
    delete patch.isAdmin;
    delete patch.isBanned;
    delete patch.boostExpiresAt;
    if (patch.isVerifiedAlevi === true) delete patch.isVerifiedAlevi;
    if (
      patch.verificationStatus === "approved" ||
      patch.verificationStatus === "rejected"
    ) {
      delete patch.verificationStatus;
    }
  } else {
    const adminPatchResponse = await enforceOwnerAdminPatch(request, uid, body, patch);
    if (adminPatchResponse) return adminPatchResponse;
  }
  if (
    !isAdminActor &&
    Object.prototype.hasOwnProperty.call(body ?? {}, "requestedBadge")
  ) {
    const allowedApplicationBadges = await loadApplicationBadgeIds();
    const requestedBadge = cleanText(body?.requestedBadge, 80);
    if (!requestedBadge || !allowedApplicationBadges.includes(requestedBadge)) {
      return NextResponse.json(
        { error: "Bu rozet başvuru için açık değil." },
        { status: 400 },
      );
    }
  }
  if (
    !wantsAdminGrant(body) &&
    Array.isArray(patch.badges) &&
    patch.badges.includes("admin")
  ) {
    const safeBadges = stripReservedAdminBadges(patch.badges);
    patch.badges = safeBadges.length ? safeBadges : undefined;
  }
  profilePayloadCache.delete(uid);
  const identityPhone = cleanPhoneNumber(body?.phoneNumber);
  if (identityPhone) {
    const authPhone = cleanPhoneNumber(auth.phoneNumber);
    if (process.env.NODE_ENV === "production" && authPhone && authPhone !== identityPhone) {
      return NextResponse.json(
        { error: "Başvurudan önce telefon doğrulamasını tamamla." },
        { status: 403 },
      );
    }

    const db = hasMongoConfig() ? await getMongoDb() : null;
    await db?.collection("identity_verification_requests").updateMany(
      { uid, status: "pending" },
      {
        $set: {
          status: "approved",
          reviewerId: "phone-verification",
          reviewedAt: now,
          updatedAt: now,
        },
        $unset: {
          phoneNumber: "",
          tcIdentityLast4: "",
          tcIdentityEncrypted: "",
          tcIdentityNumber: "",
        },
      },
    );
    Object.assign(patch, {
      phoneNumber: identityPhone,
      phoneVerifiedAt: now.toISOString(),
      influencerApprovedAt: now.toISOString(),
      verificationStatus: "approved",
      role: "influencer",
    });
    await writeAuditLog({
      action: "profile.phone_verified_creator",
      status: "success",
      actorId: uid,
      request,
      metadata: { phoneVerified: true },
    });
  }
  if (
    Object.prototype.hasOwnProperty.call(body ?? {}, "username") &&
    rawUsername &&
    !username
  ) {
    return NextResponse.json(
      {
        error: "Kullanici adi en az 3 karakter olmali ve harf/rakam/_ icermeli.",
      },
      { status: 400 },
    );
  }
  const unset: Record<string, ""> = {};
  if (
    isAdminActor &&
    Object.prototype.hasOwnProperty.call(body ?? {}, "badge") &&
    !cleanText(body?.badge, 80)
  ) {
    unset.badge = "";
  }
  if (
    isAdminActor &&
    Object.prototype.hasOwnProperty.call(body ?? {}, "badges") &&
    cleanBadges(body?.badges, cleanText(body?.badge, 80)).length === 0
  ) {
    unset.badges = "";
  }
  if (Object.prototype.hasOwnProperty.call(body ?? {}, "username") && !rawUsername) {
    unset.username = "";
  }
  if (
    Object.prototype.hasOwnProperty.call(body ?? {}, "birthDate") &&
    !cleanText(body?.birthDate, 10)
  ) {
    unset.birthDate = "";
  }
  if (
    Object.prototype.hasOwnProperty.call(body ?? {}, "socialLinks") &&
    Object.keys(cleanSocialLinks(body?.socialLinks) ?? {}).length === 0
  ) {
    unset.socialLinks = "";
  }
  for (const key of Object.keys(unset)) {
    delete patch[key as keyof typeof patch];
  }

  if (!hasMongoConfig()) {
    if (
      username &&
      Array.from(localProfiles.values()).some(
        (profile) => profile.username === username && profile.uid !== uid,
      )
    ) {
      return NextResponse.json({ error: "Bu kullanici adi alinmis." }, { status: 409 });
    }
    const current = localProfiles.get(uid);
    const nextProfile: SocialProfile = {
      uid,
      displayName,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
      ...current,
      ...patch,
      walletId: current?.walletId ?? createWalletId(),
    };
    if (unset.badge !== undefined) delete nextProfile.badge;
    if (unset.badges !== undefined) delete nextProfile.badges;
    if (unset.username !== undefined) delete nextProfile.username;
    if (unset.birthDate !== undefined) delete nextProfile.birthDate;
    localProfiles.set(uid, nextProfile);
    return NextResponse.json({
      configured: false,
      profile: serializeProfile(nextProfile),
    });
  }

  const db = await getMongoDb();
  if (username) {
    const existingUsername = await db
      .collection<SocialProfile>("profiles")
      .findOne({ username, uid: { $ne: uid } });
    if (existingUsername) {
      return NextResponse.json({ error: "Bu kullanici adi alinmis." }, { status: 409 });
    }
  }
  await db.collection<SocialProfile>("profiles").updateOne(
    { uid },
    {
      $set: { ...patch, displayName, updatedAt: now },
      ...(Object.keys(unset).length ? { $unset: unset } : {}),
      $setOnInsert: {
        uid,
        walletId: createWalletId(),
        tokenBalance: 0,
        supportBalance: 0,
        fireBalance: 0,
        createdAt: now,
      },
    },
    { upsert: true },
  );

  const profile = await db.collection<SocialProfile>("profiles").findOne({ uid });
  await Promise.all([
    deleteCacheByPrefix(`profiles:uid:${uid}`),
    deleteCacheByPrefix(`profiles:v2:uid:${uid}`),
    deleteCacheByPrefix(`profiles:v3:uid:${uid}`),
    deleteCacheByPrefix(`profiles:username:${username || ""}`),
    deleteCacheByPrefix(`profiles:graphql:${uid}:`),
    deleteCacheByPrefix("profiles:admin:"),
    deleteCacheByPrefix("profiles:v2:admin:"),
    deleteCacheByPrefix("profiles:v3:admin:"),
    deleteCacheByPrefix("feed:"),
    deleteCacheByPrefix(`creator:${uid}:`),
  ]);
  return NextResponse.json({
    configured: true,
    profile: profile ? serializeProfile(profile) : null,
  });
}

export async function DELETE(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const uid = cleanText(body?.uid, 160);
  const actorId = cleanText(body?.actorId, 160);
  const selfDelete = body?.self === true && actorId === uid;
  if (!uid || !actorId) {
    return NextResponse.json(
      { error: "Kullanici ve islem sahibi gerekli." },
      { status: 400 },
    );
  }

  const rateLimited = checkRateLimit({
    key: `profile-delete:${getClientIp(request)}:${actorId}`,
    limit: 8,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  profilePayloadCache.delete(uid);

  if (selfDelete) {
    const auth = await verifyAuthToken(request);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    if (auth.uid !== uid) {
      return NextResponse.json(
        { error: "Bu hesap sadece sahibi tarafindan silinebilir." },
        { status: 403 },
      );
    }
  }

  if (!hasMongoConfig()) {
    if (!selfDelete) {
      const admin = await requireOwnerAdmin(request);
      if (!admin.ok) return admin.response;
      if (actorId === uid || admin.uid !== actorId) {
        return NextResponse.json(
          { error: "Bu silme islemi icin admin yetkisi gerekli." },
          { status: 403 },
        );
      }
    }
    localProfiles.delete(uid);
    return NextResponse.json({ configured: false, ok: true });
  }

  const db = await getMongoDb();
  if (!selfDelete) {
    const admin = await requireOwnerAdmin(request);
    if (!admin.ok) return admin.response;
    if (admin.uid !== actorId) {
      return NextResponse.json(
        { error: "Bu silme islemi icin admin yetkisi gerekli." },
        { status: 403 },
      );
    }
    if (actorId === uid) {
      return NextResponse.json(
        { error: "Admin panelinden kendi hesabini silemezsin." },
        { status: 400 },
      );
    }
  }

  const now = new Date();
  await scrubUserFromSharedDocuments(db, uid, now);
  await deleteUserOwnedDocuments(db, uid);
  if (!selfDelete) {
    await writeAuditLog({
      action: selfDelete ? "profile.self_delete" : "profile.admin_delete",
      status: "success",
      actorId,
      request,
      metadata: { deletedAt: now.toISOString(), purgedUserData: true },
    });
  }

  await Promise.all([
    deleteCacheByPrefix(`profiles:uid:${uid}`),
    deleteCacheByPrefix(`profiles:v2:uid:${uid}`),
    deleteCacheByPrefix(`profiles:v3:uid:${uid}`),
    deleteCacheByPrefix(`profiles:graphql:${uid}:`),
    deleteCacheByPrefix("profiles:admin:"),
    deleteCacheByPrefix("profiles:v2:admin:"),
    deleteCacheByPrefix("profiles:v3:admin:"),
    deleteCacheByPrefix("feed:"),
    deleteCacheByPrefix(`creator:${uid}:`),
    deleteCacheByPrefix("fire:"),
  ]);

  if (selfDelete) {
    await deleteLocalAuthAccount(uid);
  }

  return NextResponse.json({ configured: true, ok: true });
}
