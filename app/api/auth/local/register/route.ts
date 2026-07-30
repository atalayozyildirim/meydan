import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../../../lib/security";
import {
  createLocalAuthAccount,
  createLocalSessionToken,
  serializeLocalAuthUser,
} from "../../../../../lib/auth/localAuthServer";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const rateLimited = checkRateLimit({
    key: `local-register:${getClientIp(request)}`,
    limit: 12,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  try {
    const account = await createLocalAuthAccount({
      email: String(body?.email ?? ""),
      password: String(body?.password ?? ""),
      displayName: String(body?.displayName ?? ""),
    });
    const user = serializeLocalAuthUser(account);
    return NextResponse.json({
      user,
      token: createLocalSessionToken(user),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Hesap acilamadi." },
      { status: 400 },
    );
  }
}
