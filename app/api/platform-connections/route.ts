import { NextResponse } from "next/server";
import { hasMongoConfig } from "../../../lib/db/mongodb";
import {
  disconnectProvider,
  listPlatformConnections,
} from "../../../lib/platformApis/platformConnections";
import { closeProviderChatListener } from "../../../lib/providerChatRuntime/providerChatRuntime";
import { rejectSuspiciousRequest } from "../../../lib/security";
import { verifyAuthRequest } from "../../../lib/server/serverAuth";

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function GET(request: Request) {
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { connections: [], error: "Provider baglantisi icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const uid = cleanText(new URL(request.url).searchParams.get("uid"), 160);
  if (!uid)
    return NextResponse.json({ error: "Kullanici id gerekli." }, { status: 400 });
  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }
  return NextResponse.json({ connections: await listPlatformConnections(uid) });
}

export async function DELETE(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const blocked = rejectSuspiciousRequest(request, body);
  if (blocked) return blocked;
  const uid = cleanText(body?.uid, 160);
  const provider = cleanText(body?.provider, 20);
  if (!uid || (provider !== "twitch" && provider !== "kick")) {
    return NextResponse.json(
      { error: "Provider veya kullanici eksik." },
      { status: 400 },
    );
  }
  const authCheck = await verifyAuthRequest(request, uid);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  await disconnectProvider(uid, provider);
  closeProviderChatListener(uid, provider);
  return NextResponse.json({ ok: true });
}
