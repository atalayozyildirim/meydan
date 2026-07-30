import type { Db } from "mongodb";
import type { DashboardRepositoryInput } from "./dashboard.types";

export async function sumCreatorAmount(
  db: Db,
  collection: string,
  filter: Record<string, unknown>,
) {
  const [result] = await db
    .collection(collection)
    .aggregate<{ total: number }>([
      { $match: filter },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ])
    .toArray();
  return result?.total ?? 0;
}

export async function dailyCreatorCounts(
  db: Db,
  collection: string,
  filter: Record<string, unknown>,
  valueField?: string,
) {
  return db
    .collection(collection)
    .aggregate<{ _id: string; total: number }>([
      { $match: filter },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          total: valueField ? { $sum: `$${valueField}` } : { $sum: 1 },
        },
      },
    ])
    .toArray();
}

export async function loadCreatorDashboardRows({
  db,
  uid,
  since,
}: DashboardRepositoryInput) {
  const supportFilter = { postAuthorId: uid };
  return Promise.all([
    db.collection("profiles").findOne(
      { uid },
      {
        projection: {
          uid: 1,
          displayName: 1,
          role: 1,
          fireBalance: 1,
          supportBalance: 1,
          creatorLinks: 1,
          influencerApprovedAt: 1,
        },
      },
    ),
    sumCreatorAmount(db, "fire_transactions", { receiverId: uid, type: "send" }),
    sumCreatorAmount(db, "fire_transactions", { senderId: uid, type: "withdraw" }),
    sumCreatorAmount(db, "support_events", supportFilter),
    loadTopSupporters(db, uid),
    loadTopPosts(db, uid),
    dailyCreatorCounts(
      db,
      "support_events",
      { postAuthorId: uid, createdAt: { $gte: since } },
      "amount",
    ),
    dailyCreatorCounts(
      db,
      "fire_transactions",
      { receiverId: uid, type: "send", createdAt: { $gte: since } },
      "amount",
    ),
  ]);
}

function loadTopSupporters(db: Db, uid: string) {
  return db
    .collection("support_events")
    .aggregate([
      { $match: { postAuthorId: uid } },
      {
        $group: {
          _id: "$senderId",
          senderName: { $last: "$senderName" },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
      { $limit: 8 },
    ])
    .toArray();
}

function loadTopPosts(db: Db, uid: string) {
  return db
    .collection("feed_posts")
    .find(
      { authorId: uid },
      {
        projection: {
          text: 1,
          supportTotal: 1,
          supportCount: 1,
          likes: 1,
          replies: 1,
          createdAt: 1,
        },
      },
    )
    .sort({ supportTotal: -1, createdAt: -1 })
    .limit(8)
    .toArray();
}
