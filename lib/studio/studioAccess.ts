import { isAdminAuth } from "../admin/adminAuth";
import { writeAuditLog } from "../admin/auditLog";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { verifyAuthToken } from "../server/serverAuth";

export type CreatorModerator = {
  uid: string;
  displayName?: string;
  username?: string;
  photoURL?: string;
  addedBy?: string;
  addedAt?: Date | string;
};

export type StudioModeratorFor = {
  creatorId: string;
  creatorName?: string;
  addedBy?: string;
  addedAt?: Date | string;
};

export type StudioAccessProfile = {
  uid?: string;
  email?: string;
  displayName?: string;
  username?: string;
  photoURL?: string;
  role?: string;
  influencerApprovedAt?: Date | string;
  creatorModerators?: CreatorModerator[];
  studioModeratorFor?: StudioModeratorFor[];
};

export type StudioAccessResult = {
  ok: true;
  uid: string;
  email: string;
  creatorId: string;
  isOwner: boolean;
  isAdmin: boolean;
  isModerator: boolean;
  creatorProfile: StudioAccessProfile | null;
};

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export function cleanCreatorId(value: unknown) {
  return cleanText(value, 160);
}

export function serializeStudioModerator(item: CreatorModerator) {
  return {
    uid: cleanText(item.uid, 160),
    displayName: cleanText(item.displayName, 120),
    username: cleanText(item.username, 40),
    photoURL: cleanText(item.photoURL, 600),
    addedBy: cleanText(item.addedBy, 160),
    addedAt: item.addedAt instanceof Date ? item.addedAt.toISOString() : item.addedAt,
  };
}

export function serializeStudioModeratorFor(item: StudioModeratorFor) {
  return {
    creatorId: cleanText(item.creatorId, 160),
    creatorName: cleanText(item.creatorName, 120),
    addedBy: cleanText(item.addedBy, 160),
    addedAt: item.addedAt instanceof Date ? item.addedAt.toISOString() : item.addedAt,
  };
}

export async function resolveStudioAccess(request: Request, creatorId: string) {
  const auth = await verifyAuthToken(request);
  if (!auth.ok) return auth;

  const targetCreatorId = cleanCreatorId(creatorId);
  if (!targetCreatorId) {
    return {
      ok: false as const,
      status: 400,
      error: "Yayıncı kimliği gerekli.",
    };
  }

  const isOwner = auth.uid === targetCreatorId;
  const isAdmin = await isAdminAuth(auth);
  let creatorProfile: StudioAccessProfile | null = null;
  let isModerator = false;

  if (hasMongoConfig()) {
    const db = await getMongoDb();
    creatorProfile = await db.collection<StudioAccessProfile>("profiles").findOne(
      { uid: targetCreatorId },
      {
        projection: {
          uid: 1,
          displayName: 1,
          username: 1,
          photoURL: 1,
          role: 1,
          influencerApprovedAt: 1,
          creatorModerators: 1,
        },
      },
    );
    isModerator = Boolean(
      creatorProfile?.creatorModerators?.some((item) => item.uid === auth.uid),
    );
  }

  return {
    ok: true as const,
    uid: auth.uid,
    email: auth.email,
    creatorId: targetCreatorId,
    isOwner,
    isAdmin,
    isModerator,
    creatorProfile,
  };
}

export async function requireStudioAccess(
  request: Request,
  creatorId: string,
  options: { allowModerator?: boolean; manageModerators?: boolean } = {},
): Promise<StudioAccessResult | { ok: false; response: Response }> {
  const access = await resolveStudioAccess(request, creatorId);
  if (!access.ok) {
    return {
      ok: false,
      response: Response.json({ error: access.error }, { status: access.status }),
    };
  }

  const canUseStudio =
    access.isOwner ||
    access.isAdmin ||
    (options.allowModerator !== false && access.isModerator);
  const canManageModerators = access.isOwner || access.isAdmin;
  const targetIsApprovedCreator =
    access.isAdmin ||
    access.creatorProfile?.role === "influencer" ||
    Boolean(access.creatorProfile?.influencerApprovedAt);
  const allowed = options.manageModerators ? canManageModerators : canUseStudio;

  // Creator-moderator yetkisi server tarafında çözülür; client'tan gelen rol/flag bilgisine güvenmiyoruz.
  if (!allowed || !targetIsApprovedCreator) {
    void writeAuditLog({
      action: "studio_access.denied",
      status: "blocked",
      actorId: access.uid,
      targetId: access.creatorId,
      request,
      metadata: {
        manageModerators: Boolean(options.manageModerators),
        allowModerator: options.allowModerator !== false,
        isModerator: access.isModerator,
        targetIsApprovedCreator,
      },
    });
    return {
      ok: false,
      response: Response.json(
        {
          error: "Bu Studio işlemi için creator veya yetkili moderatör olmalısın.",
        },
        { status: 403 },
      ),
    };
  }

  return access;
}
