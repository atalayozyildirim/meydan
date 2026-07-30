import { NextResponse } from "next/server";
import { isAdminAuth } from "../../../../lib/admin/adminAuth";
import { hasMongoConfig } from "../../../../lib/db/mongodb";
import { verifyAuthToken } from "../../../../lib/server/serverAuth";
import { generateCreatorAnalysis } from "../../../../src/modules/ai/ai.service";

function cleanText(value: unknown, maxLength = 160) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  if (!hasMongoConfig()) return jsonError("AI analizi icin MongoDB gerekli.", 503);

  const auth = await verifyAuthToken(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const requestedCreatorId = cleanText(body?.creatorId);
  const platform = cleanText(body?.platform, 20) === "twitch" ? "twitch" : "kick";
  const creatorId = requestedCreatorId || auth.uid;
  if (creatorId !== auth.uid && !(await isAdminAuth(auth))) {
    return jsonError("Bu creator icin AI analizi olusturma yetkin yok.", 403);
  }

  try {
    return NextResponse.json({
      aiAnalysis: await generateCreatorAnalysis(creatorId, platform),
    });
  } catch (error) {
    console.error("creator analysis failed", error);
    return NextResponse.json({
      aiAnalysis: {
        summary: "AI analizi şu anda oluşturulamadı.",
        strengths: [],
        weaknesses: [],
        suggestions: [],
        bestStreamingTimes: [],
        chatInsights: [],
        growthTips: [],
      },
    });
  }
}
