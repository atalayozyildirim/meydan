import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { isAdminAuth, requireOwnerAdmin } from "../../../lib/admin/adminAuth";
import { writeAuditLog } from "../../../lib/admin/auditLog";
import { resolveCreatorLinksFromConnections } from "../../../lib/creator/creatorLinksRepair";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import { createNotification } from "../../../lib/util/notifications";
import { rejectSuspiciousRequest } from "../../../lib/security";
import { cleanPlainText } from "../../../lib/security/xss";
import { verifyAuthToken } from "../../../lib/server/serverAuth";

function cleanText(value: unknown, maxLength = 160) {
  return cleanPlainText(value, maxLength);
}

function serializeDate(value: unknown) {
  return value instanceof Date ? value.toISOString() : value;
}

function serializeDoc(doc: Record<string, unknown>) {
  const {
    phoneNumber: _phoneNumber,
    tcIdentityLast4: _tcIdentityLast4,
    tcIdentityEncrypted: _tcIdentityEncrypted,
    tcIdentityNumber: _tcIdentityNumber,
    ...safeDoc
  } = doc;
  return {
    ...safeDoc,
    id: doc._id?.toString(),
    _id: undefined,
    hasPhoneNumber: Boolean(doc.phoneNumber),
    createdAt: serializeDate(doc.createdAt),
    updatedAt: serializeDate(doc.updatedAt),
    reviewedAt: serializeDate(doc.reviewedAt),
  };
}

export async function GET(request: Request) {
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Kimlik onaylari icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const params = new URL(request.url).searchParams;
  const status = cleanText(params.get("status"), 24) || "pending";
  const uid = cleanText(params.get("uid"), 160);
  const db = await getMongoDb();
  if (uid) {
    const auth = await verifyAuthToken(request);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    if (auth.uid !== uid && !(await isAdminAuth(auth))) {
      return NextResponse.json(
        { error: "Kimlik kaydi icin yetki gerekli." },
        { status: 403 },
      );
    }
    const requestItem = await db
      .collection("identity_verification_requests")
      .findOne({ uid }, { sort: { createdAt: -1 }, maxTimeMS: 1600 });
    return NextResponse.json({
      request: requestItem ? serializeDoc(requestItem) : null,
    });
  }

  if (params.get("admin") !== "1") {
    return NextResponse.json({ error: "Admin yetkisi gerekli." }, { status: 403 });
  }
  const admin = await requireOwnerAdmin(request);
  if (!admin.ok) return admin.response;

  const requests = await db
    .collection("identity_verification_requests")
    .find(status === "all" ? {} : { status })
    .sort({ createdAt: -1 })
    .limit(200)
    .maxTimeMS(1600)
    .toArray();

  return NextResponse.json({ requests: requests.map(serializeDoc) });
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
      { error: "Kimlik onaylari icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const id = cleanText(body?.id, 80);
  const status = cleanText(body?.status, 24);
  const admin = await requireOwnerAdmin(request);
  if (!admin.ok) return admin.response;
  const reviewerId = admin.uid;
  if (!ObjectId.isValid(id) || !["approved", "rejected"].includes(status)) {
    return NextResponse.json({ error: "Gecersiz onay istegi." }, { status: 400 });
  }

  const db = await getMongoDb();
  const requests = db.collection("identity_verification_requests");
  const profiles = db.collection("profiles");
  const current = await requests.findOne({ _id: new ObjectId(id) });
  if (!current) {
    return NextResponse.json({ error: "Onay kaydi bulunamadi." }, { status: 404 });
  }

  const now = new Date();
  await requests.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        status,
        reviewerId,
        reviewedAt: now,
        updatedAt: now,
      },
    },
  );

  if (status === "approved") {
    const creatorLinks = await resolveCreatorLinksFromConnections(
      cleanText(current.uid, 160),
      current.creatorLinks as Record<string, string> | undefined,
    );
    await profiles.updateOne(
      { uid: current.uid },
      {
        $set: {
          phoneVerifiedAt: now.toISOString(),
          influencerApprovedAt: now.toISOString(),
          creatorLinks,
          role: "influencer",
          updatedAt: now,
        },
      },
    );
  }

  await createNotification({
    userId: cleanText(current.uid, 160),
    type: "identity.review",
    title:
      status === "approved"
        ? "Influencer onayin tamam"
        : "Influencer basvurun reddedildi",
    body:
      status === "approved"
        ? "Fire cekimi ve influencer ozellikleri hesabinda aktif edildi."
        : "Basvurun reddedildi. Bilgilerini kontrol edip yeniden basvurabilirsin.",
    href: "/store",
    metadata: { requestId: id, status },
  });

  await writeAuditLog({
    action: "profile.identity_review",
    status: status === "approved" ? "success" : "blocked",
    actorId: reviewerId,
    targetId: cleanText(current.uid, 160),
    request,
    metadata: {
      requestId: id,
      decision: status,
    },
  });

  return NextResponse.json({ ok: true });
}
