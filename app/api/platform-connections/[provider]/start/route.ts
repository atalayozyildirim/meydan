import { NextResponse } from "next/server";
import { hasMongoConfig } from "../../../../../lib/db/mongodb";
import {
  createProviderAuthorizationUrl,
  getProviderConfig,
  type StreamProvider,
} from "../../../../../lib/platformApis/platformConnections";
import { verifyAuthRequest } from "../../../../../lib/server/serverAuth";

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function GET(
  request: Request,
  context: { params: Promise<{ provider: string }> },
) {
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Provider baglantisi icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const { provider: rawProvider } = await context.params;
  const provider =
    rawProvider === "twitch" || rawProvider === "kick" ? rawProvider : "";
  const params = new URL(request.url).searchParams;
  const uid = cleanText(params.get("uid"), 160);
  const returnTo = cleanText(params.get("returnTo"), 500);
  const action = cleanText(params.get("action"), 50);

  if (!provider || !getProviderConfig(provider)) {
    return NextResponse.json({ error: "Provider eksik." }, { status: 400 });
  }

  if (!uid && action !== "login") {
    return NextResponse.json({ error: "Kullanici bilgisi eksik." }, { status: 400 });
  }

  if (uid) {
    const authCheck = await verifyAuthRequest(request, uid, {
      allowQueryToken: true,
    });
    if (!authCheck.ok) {
      return NextResponse.json(
        { error: authCheck.error },
        { status: authCheck.status },
      );
    }
  }

  try {
    const url = await createProviderAuthorizationUrl({
      request,
      uid,
      provider: provider as StreamProvider,
      returnTo,
    });
    return NextResponse.redirect(url);
  } catch (caught) {
    return NextResponse.json(
      {
        error:
          caught instanceof Error
            ? caught.message
            : "Provider baglantisi baslatilamadi.",
      },
      { status: 500 },
    );
  }
}
