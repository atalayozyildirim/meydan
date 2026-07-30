import { NextResponse } from "next/server";
import {
  ApiError,
  getFollowState,
  listFollowingProfiles,
  setFollowState,
} from "../../../lib/feedService/feedService";
import { verifyAuthRequest } from "../../../lib/server/serverAuth";

function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  return NextResponse.json({ error: "Takip islemi tamamlanamadi." }, { status: 500 });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try {
    if (params.get("list") === "following") {
      const viewerId = params.get("viewerId") ?? "";
      const authCheck = await verifyAuthRequest(request, viewerId);
      if (!authCheck.ok) {
        return NextResponse.json(
          { error: authCheck.error },
          { status: authCheck.status },
        );
      }
      return NextResponse.json(
        await listFollowingProfiles({
          viewerId,
          limit: Number(params.get("limit") ?? 100),
        }),
      );
    }

    const viewerId = params.get("viewerId") ?? "";
    if (viewerId) {
      const authCheck = await verifyAuthRequest(request, viewerId);
      if (!authCheck.ok) {
        return NextResponse.json(
          { error: authCheck.error },
          { status: authCheck.status },
        );
      }
    }
    return NextResponse.json(
      await getFollowState({
        viewerId,
        targetId: params.get("targetId"),
      }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  try {
    return NextResponse.json(
      await setFollowState({
        followerId: typeof body?.followerId === "string" ? body.followerId : "",
        followingId: typeof body?.followingId === "string" ? body.followingId : "",
        action: typeof body?.action === "string" ? body.action : "",
        request,
      }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
