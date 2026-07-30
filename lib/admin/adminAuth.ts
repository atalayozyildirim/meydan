import { NextResponse } from "next/server";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { verifyAuthToken } from "../server/serverAuth";
import { isOwnerAdminEmail } from "./adminPolicy";

type VerifiedAuth = {
  uid: string;
  email: string;
};

export async function resolveAdminRoleForAuth(auth: VerifiedAuth) {
  if (isOwnerAdminEmail(auth.email)) {
    return "admin" as const;
  }

  if (!hasMongoConfig()) return null;

  const db = await getMongoDb();
  const profile = await db
    .collection("profiles")
    .findOne({ uid: auth.uid }, { projection: { role: 1, isAdmin: 1, isBanned: 1 } });
  if (
    profile?.isBanned !== true &&
    (profile?.isAdmin === true || profile?.role === "admin")
  ) {
    return "admin" as const;
  }

  return null;
}

export async function isAdminAuth(auth: VerifiedAuth) {
  return Boolean(await resolveAdminRoleForAuth(auth));
}

export async function requireOwnerAdmin(request: Request) {
  const auth = await verifyAuthToken(request);
  if (!auth.ok) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: auth.error }, { status: auth.status }),
    };
  }

  const role = await resolveAdminRoleForAuth(auth);
  if (role) {
    return { ok: true as const, uid: auth.uid, email: auth.email, role };
  }

  return {
    ok: false as const,
    response: NextResponse.json(
      { error: "Bu işlem için admin yetkisi gerekli." },
      { status: 403 },
    ),
  };
}

export async function requireOwnerOnlyAdmin(request: Request) {
  return requireOwnerAdmin(request);
}

export async function requireAdminOrModerator(request: Request) {
  const auth = await verifyAuthToken(request);
  if (!auth.ok) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: auth.error }, { status: auth.status }),
    };
  }

  if (isOwnerAdminEmail(auth.email)) {
    return {
      ok: true as const,
      uid: auth.uid,
      email: auth.email,
      role: "admin",
    };
  }

  if (hasMongoConfig()) {
    const db = await getMongoDb();
    const profile = await db
      .collection("profiles")
      .findOne({ uid: auth.uid }, { projection: { role: 1, isAdmin: 1, isBanned: 1 } });
    const canModerate =
      profile?.isBanned !== true &&
      (profile?.isAdmin === true ||
        profile?.role === "admin" ||
        profile?.role === "moderator");
    if (canModerate) {
      return {
        ok: true as const,
        uid: auth.uid,
        email: auth.email,
        role: profile?.role === "moderator" ? "moderator" : "admin",
      };
    }
  }

  return {
    ok: false as const,
    response: NextResponse.json(
      { error: "Bu işlem için admin veya moderatör yetkisi gerekli." },
      { status: 403 },
    ),
  };
}
