import { verifyLocalSessionToken } from "../auth/localAuthServer";

type VerifyAuthTokenOptions = {
  allowQueryToken?: boolean;
};

export async function verifyAuthToken(
  request: Request,
  options: VerifyAuthTokenOptions = {},
) {
  const authorization = request.headers.get("authorization") ?? "";
  const token =
    authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ||
    (options.allowQueryToken
      ? new URL(request.url).searchParams.get("token")?.trim()
      : "");
  if (!token) {
    return { ok: false as const, status: 401, error: "Oturum tokeni gerekli." };
  }
  const user = await verifyLocalSessionToken(token).catch(() => null);
  if (!user) {
    return { ok: false as const, status: 401, error: "Oturum dogrulanamadi." };
  }
  return {
    ok: true as const,
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    phoneNumber: "",
  };
}

export async function verifyAuthRequest(
  request: Request,
  expectedUid: string,
  options: VerifyAuthTokenOptions = {},
) {
  const auth = await verifyAuthToken(request, options);
  if (!auth.ok) return auth;
  const { uid } = auth;
  if (uid !== expectedUid) {
    return {
      ok: false as const,
      status: 403,
      error: "Bu islem farkli kullanici icin yapilamaz.",
    };
  }
  return auth;
}
