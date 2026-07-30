import { NextResponse } from "next/server";
import {
  ApiError,
  createFeedPost,
  deleteFeedComment,
  deleteFeedPost,
  getFeedPost,
  listFeedPosts,
  updateFeedPost,
} from "../../../lib/feedService/feedService";
import { normalizeCommunityId } from "../../../util/communities/communitySecurity";

function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  return NextResponse.json({ error: "Feed islemi tamamlanamadi." }, { status: 500 });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("id");

  try {
    if (id) {
      return NextResponse.json(
        await getFeedPost({
          id,
          viewerId: params.get("viewerId") ?? "",
          request,
        }),
      );
    }

    const rawCommunityId = params.get("communityId");
    const communityId = normalizeCommunityId(rawCommunityId);
    if (rawCommunityId && !communityId) {
      throw new ApiError("Gecersiz topluluk parametresi.", 400);
    }

    return NextResponse.json(
      await listFeedPosts({
        viewerId: params.get("viewerId") ?? "",
        authorId: params.get("authorId"),
        communityId: communityId || null,
        cursor: params.get("cursor"),
        limit: Number(params.get("limit") ?? 20),
        source: params.get("source"),
        request,
      }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  try {
    return NextResponse.json(await createFeedPost({ ...body, request }));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);

  try {
    return NextResponse.json(await updateFeedPost({ ...body, request }));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  const params = new URL(request.url).searchParams;
  const commentId = params.get("commentId");

  try {
    if (commentId) {
      return NextResponse.json(
        await deleteFeedComment({
          id: params.get("id"),
          commentId,
          replyId: params.get("replyId"),
          request,
        }),
      );
    }

    return NextResponse.json(
      await deleteFeedPost({
        id: params.get("id"),
        request,
      }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
