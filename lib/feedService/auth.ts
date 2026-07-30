import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { isProfileApproved } from "../security/verification";
import { verifyAuthToken } from "../server/serverAuth";
import { ApiError } from "./shared";

export async function requireAuthenticatedUser(
  request: Request | undefined,
  expectedUid?: string,
) {
  if (!request) throw new ApiError("Oturum tokeni gerekli.", 401);
  const auth = await verifyAuthToken(request);
  if (!auth.ok) throw new ApiError(auth.error, auth.status);
  if (expectedUid && auth.uid !== expectedUid) {
    throw new ApiError("Bu islem farkli kullanici icin yapilamaz.", 403);
  }
  return auth;
}

export async function requireApprovedUser(
  request: Request | undefined,
  expectedUid?: string,
) {
  const auth = await requireAuthenticatedUser(request, expectedUid);
  if (!hasMongoConfig()) return auth;

  const db = await getMongoDb();
  const profile = await db.collection("profiles").findOne(
    { uid: auth.uid },
    {
      projection: {
        isAdmin: 1,
        role: 1,
        isVerifiedAlevi: 1,
        verificationStatus: 1,
        influencerApprovedAt: 1,
        isBanned: 1,
      },
    },
  );
  if (profile?.isBanned) {
    throw new ApiError("Hesabın banlı olduğu için bu işlem yapılamaz.", 403);
  }
  if (!isProfileApproved(profile as any)) {
    throw new ApiError("Bu alan için onaylı hesap gerekli.", 403);
  }
  return auth;
}
