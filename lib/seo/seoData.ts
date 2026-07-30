import { ObjectId } from "mongodb";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";

type SeoPost = {
  _id?: ObjectId;
  id?: string;
  authorId?: string;
  authorName?: string;
  text?: string;
  imageUrl?: string;
  createdAt?: Date;
  updatedAt?: Date;
};

type SeoProfile = {
  uid: string;
  displayName?: string;
  username?: string;
  photoURL?: string;
  about?: string;
  role?: string;
  isBanned?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
};

export async function getFeedPostSeo(id: string) {
  if (!hasMongoConfig() || !id) return null;
  const db = await getMongoDb();
  const filter = ObjectId.isValid(id)
    ? { $or: [{ _id: new ObjectId(id) }, { id }] }
    : { id };
  return db.collection<SeoPost>("feed_posts").findOne(filter, {
    projection: {
      id: 1,
      authorId: 1,
      authorName: 1,
      text: 1,
      imageUrl: 1,
      createdAt: 1,
      updatedAt: 1,
    },
    maxTimeMS: 1200,
  });
}

export async function getProfileSeo(uid: string) {
  if (!hasMongoConfig() || !uid) return null;
  const db = await getMongoDb();
  return db.collection<SeoProfile>("profiles").findOne(
    { uid },
    {
      projection: {
        uid: 1,
        displayName: 1,
        username: 1,
        photoURL: 1,
        about: 1,
        role: 1,
        isBanned: 1,
        createdAt: 1,
        updatedAt: 1,
      },
      maxTimeMS: 1200,
    },
  );
}

export async function getProfileSeoByUsername(username: string) {
  if (!hasMongoConfig() || !username) return null;
  const db = await getMongoDb();
  return db.collection<SeoProfile>("profiles").findOne(
    { username, isBanned: { $ne: true } },
    {
      projection: {
        uid: 1,
        displayName: 1,
        username: 1,
        photoURL: 1,
        about: 1,
        role: 1,
        isBanned: 1,
        createdAt: 1,
        updatedAt: 1,
      },
      maxTimeMS: 1200,
    },
  );
}

export async function listSitemapFeedPosts(limit = 500) {
  if (!hasMongoConfig()) return [];
  const db = await getMongoDb();
  return db
    .collection<SeoPost>("feed_posts")
    .find(
      {},
      {
        projection: { _id: 1, updatedAt: 1, createdAt: 1 },
      },
    )
    .sort({ createdAt: -1 })
    .limit(limit)
    .maxTimeMS(1600)
    .toArray();
}

export async function listSitemapProfiles(limit = 500) {
  if (!hasMongoConfig()) return [];
  const db = await getMongoDb();
  return db
    .collection<SeoProfile>("profiles")
    .find(
      { isBanned: { $ne: true } },
      {
        projection: { uid: 1, username: 1, updatedAt: 1, createdAt: 1 },
      },
    )
    .sort({ updatedAt: -1 })
    .limit(limit)
    .maxTimeMS(1600)
    .toArray();
}
