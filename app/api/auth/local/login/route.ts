import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../../../lib/security";
import {
  createLocalSessionToken,
  serializeLocalAuthUser,
  verifyLocalAuthCredentials,
} from "../../../../../lib/auth/localAuthServer";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const rateLimited = checkRateLimit({
    key: `local-login:${getClientIp(request)}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  try {
    const account = await verifyLocalAuthCredentials(
      String(body?.email ?? ""),
      String(body?.password ?? ""),
    );
    const user = serializeLocalAuthUser(account);
    return NextResponse.json({
      user,
      token: createLocalSessionToken(user),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Giris basarisiz." },
      { status: 401 },
    );
  }
}
