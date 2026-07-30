import type { Db } from "mongodb";
import { createNotification } from "../util/notifications";
import { cleanMentionUsername, cleanText, MAX_MENTIONS_PER_CONTENT } from "./shared";
import type { FeedMention, MentionProfile } from "./types";

export async function resolveFeedMentions(db: Db, usernames: string[]) {
  if (!usernames.length) return [];
  const profiles = await db
    .collection<MentionProfile>("profiles")
    .find(
      {
        username: { $in: usernames },
        isBanned: { $ne: true },
      },
      {
        projection: { uid: 1, username: 1, displayName: 1, isBanned: 1 },
      },
    )
    .limit(MAX_MENTIONS_PER_CONTENT)
    .toArray();
  const profilesByUsername = new Map(
    profiles
      .map((profile) => [cleanMentionUsername(profile.username), profile] as const)
      .filter(([username, profile]) => Boolean(username && profile.uid)),
  );
  return usernames
    .map((username) => {
      const profile = profilesByUsername.get(username);
      if (!profile?.uid || !profile.username) return null;
      const mention: FeedMention = {
        uid: cleanText(profile.uid, 160),
        username: cleanMentionUsername(profile.username),
      };
      const displayName = cleanText(profile.displayName, 120);
      if (displayName) mention.displayName = displayName;
      return mention;
    })
    .filter((mention): mention is FeedMention =>
      Boolean(mention?.uid && mention.username),
    );
}

export async function notifyFeedMentions(input: {
  mentions: FeedMention[];
  actorId: string;
  actorName: string;
  postId: string;
  context: "post" | "comment" | "reply";
  commentId?: string;
  replyId?: string;
}) {
  const seen = new Set<string>();
  const recipients = input.mentions.filter((mention) => {
    if (!mention.uid || mention.uid === input.actorId || seen.has(mention.uid))
      return false;
    seen.add(mention.uid);
    return true;
  });
  if (!recipients.length) return;

  const contextLabel =
    input.context === "post"
      ? "gönderide"
      : input.context === "reply"
        ? "yanıtta"
        : "yorumda";
  const actorName = cleanText(input.actorName, 80) || "Bir kullanıcı";

  await Promise.allSettled(
    recipients.map((mention) =>
      createNotification({
        userId: mention.uid,
        type: "feed.mention",
        title: "Meydan'da etiketlendin",
        body: `${actorName} seni bir ${contextLabel} etiketledi.`,
        href: `/feed/${input.postId}`,
        metadata: {
          actorId: input.actorId,
          postId: input.postId,
          commentId: input.commentId,
          replyId: input.replyId,
          username: mention.username,
          context: input.context,
        },
      }),
    ),
  );
}
