import { ImageResponse } from "next/og";
import { getMongoDb, hasMongoConfig } from "../../../../lib/db/mongodb";
import { absoluteUrl } from "../../../../lib/seo/seo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const size = {
  width: 1200,
  height: 630,
};

type OgFeedPost = {
  authorName?: string;
  text?: string;
  imageUrl?: string;
  createdAt?: Date;
};

async function getLatestFeedPost() {
  if (!hasMongoConfig()) return null;
  const db = await getMongoDb();
  return db.collection<OgFeedPost>("feed_posts").findOne(
    { imageUrl: { $type: "string", $ne: "" } },
    {
      sort: { createdAt: -1 },
      projection: { authorName: 1, text: 1, imageUrl: 1, createdAt: 1 },
      maxTimeMS: 1200,
    },
  );
}

function safeImageUrl(value?: string) {
  if (!value) return "";
  try {
    return new URL(value, absoluteUrl("/")).toString();
  } catch {
    return "";
  }
}

export async function GET() {
  const post = await getLatestFeedPost().catch(() => null);
  const imageUrl = safeImageUrl(post?.imageUrl);
  const postText =
    post?.text?.replace(/\s+/g, " ").trim().slice(0, 130) ||
    "Canlı feed, creator paylaşımları ve Fire destek ekonomisi.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#101114",
          color: "#f8fafc",
          fontFamily: "Arial, Helvetica, sans-serif",
          position: "relative",
        }}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        ) : null}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(90deg, rgba(16,17,20,.94), rgba(16,17,20,.62) 54%, rgba(16,17,20,.18))",
          }}
        />
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            padding: 72,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 14,
                background: "#f97316",
                color: "#101114",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 30,
                fontWeight: 900,
              }}
            >
              M
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <strong style={{ fontSize: 34 }}>Meydan Feed</strong>
              <span style={{ fontSize: 22, color: "#d1d5db" }}>meydan.world</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div
              style={{
                maxWidth: 800,
                fontSize: 74,
                fontWeight: 900,
                lineHeight: 1.02,
                letterSpacing: 0,
              }}
            >
              Feed'de şu an ne konuşuluyor?
            </div>
            <div
              style={{
                maxWidth: 860,
                fontSize: 32,
                lineHeight: 1.28,
                color: "#f3f4f6",
              }}
            >
              {postText}
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
