import { NextResponse } from "next/server";
import {
  completeProviderAuthorization,
  findProviderForOAuthState,
  providerRedirectUri,
  subscribeKickProviderEvents,
  type StreamProvider,
} from "../../../lib/platformApis/platformConnections";
import {
  ensureKickChatListener,
  ensureTwitchChatListener,
} from "../../../lib/providerChatRuntime/providerChatRuntime";
import { publicOriginFromRequest } from "../../../lib/security/requestOrigin";

function cleanProvider(value: unknown): StreamProvider | "" {
  return value === "twitch" || value === "kick" ? value : "";
}

function publicOAuthError(caught: unknown) {
  const message = caught instanceof Error ? caught.message : String(caught);
  if (/tls|ssl|alert internal error|ssl3_read_bytes|econnreset|socket/i.test(message)) {
    return "provider_tls_retry";
  }
  if (/token sunucusuna baglanilamadi/i.test(message)) return "provider_unreachable";
  if (/token alinamadi/i.test(message)) return "provider_token_failed";
  return "oauth_failed";
}

function connectedReturnUrl(input: {
  publicOrigin: string;
  returnTo?: string;
  provider: StreamProvider;
  login: string;
}) {
  const target = input.returnTo
    ? new URL(input.returnTo, input.publicOrigin)
    : new URL("/feed", input.publicOrigin);
  target.searchParams.set("provider", input.provider);
  target.searchParams.set("connection", "connected");
  target.searchParams.set("login", input.login);
  return target;
}

function pendingLoginUrl(input: {
  publicOrigin: string;
  result: Awaited<ReturnType<typeof completeProviderAuthorization>>;
}) {
  const loginRedirect = new URL("/login", input.publicOrigin);
  loginRedirect.searchParams.set("platformAuth", "true");
  loginRedirect.searchParams.set("tempKey", (input.result as any).tempKey || "");
  loginRedirect.searchParams.set("provider", input.result.provider);
  loginRedirect.searchParams.set("login", input.result.login);
  loginRedirect.searchParams.set(
    "providerUserId",
    (input.result as any).providerUserId || "",
  );
  const email = (input.result as any).email || "";
  if (email) {
    loginRedirect.searchParams.set("email", email);
  }
  loginRedirect.searchParams.set("hash", (input.result as any).hash || "");
  loginRedirect.searchParams.set(
    "displayName",
    (input.result as any).displayName || "",
  );
  loginRedirect.searchParams.set(
    "profileImageUrl",
    (input.result as any).profileImageUrl || "",
  );
  if (input.result.returnTo) {
    loginRedirect.searchParams.set("next", input.result.returnTo);
  }

  return loginRedirect;
}

export async function handlePlatformConnectionCallback(
  request: Request,
  providerHint: string = "",
) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const error = url.searchParams.get("error") ?? "";
  const explicitProvider = cleanProvider(
    url.searchParams.get("provider") || providerHint,
  );
  const provider = explicitProvider || (await findProviderForOAuthState(state));
  const publicOrigin = publicOriginFromRequest(request);
  const redirect = new URL("/store", publicOrigin);

  if (error) {
    redirect.searchParams.set("provider", provider || "unknown");
    redirect.searchParams.set("connection", "error");
    redirect.searchParams.set(
      "reason",
      /redirect/i.test(error) ? "invalid_redirect_uri" : error.slice(0, 120),
    );
    if (provider) {
      redirect.searchParams.set("expected", providerRedirectUri(request, provider));
    }
    return NextResponse.redirect(redirect);
  }

  if (!provider || !code || !state) {
    redirect.searchParams.set("connection", "error");
    redirect.searchParams.set("reason", "missing_oauth_state");
    return NextResponse.redirect(redirect);
  }

  try {
    const result = await completeProviderAuthorization({
      request,
      provider,
      code,
      state,
    });

    if (!result.uid) {
      return NextResponse.redirect(pendingLoginUrl({ publicOrigin, result }));
    }

    if (result.provider === "twitch") {
      void ensureTwitchChatListener(result.uid).catch(() => null);
    }
    if (result.provider === "kick") {
      void ensureKickChatListener(result.uid).catch(() => null);
      void subscribeKickProviderEvents(result.uid).catch(() => null);
    }

    return NextResponse.redirect(
      connectedReturnUrl({
        publicOrigin,
        returnTo: result.returnTo,
        provider: result.provider,
        login: result.login,
      }),
    );
  } catch (caught) {
    redirect.searchParams.set("provider", provider);
    redirect.searchParams.set("connection", "error");
    redirect.searchParams.set("reason", publicOAuthError(caught));
    return NextResponse.redirect(redirect);
  }
}
