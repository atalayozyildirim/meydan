import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../../../lib/security";
import { updateLocalAuthPassword } from "../../../../../lib/auth/localAuthServer";
import { verifyAuthToken } from "../../../../../lib/server/serverAuth";

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const auth = await verifyAuthToken(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rateLimited = checkRateLimit({
    key: `local-password:${getClientIp(request)}:${auth.uid}`,
    limit: 8,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  try {
    await updateLocalAuthPassword({
      uid: auth.uid,
      currentPassword: String(body?.currentPassword ?? ""),
      newPassword: String(body?.newPassword ?? ""),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sifre guncellenemedi." },
      { status: 400 },
    );
  }
}
