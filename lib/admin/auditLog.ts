import { getAiDatabase, hasAiDatabaseConfig } from "../db/aiDatabase";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { getClientIp } from "../security";
import { cleanPlainText } from "../security/xss";

type AuditLogStatus = "success" | "failure" | "blocked" | "pending";

export type AuditLogInput = {
  action: string;
  status: AuditLogStatus;
  actorId?: string;
  targetId?: string;
  request?: Request;
  metadata?: Record<string, unknown>;
};

function cleanText(value: unknown, maxLength = 240) {
  return cleanPlainText(value, maxLength);
}

function cleanMetadata(metadata?: Record<string, unknown>) {
  if (!metadata) return undefined;
  return Object.fromEntries(
    Object.entries(metadata).map(([key, value]) => {
      if (/secret|key|token|authorization|password/i.test(key)) {
        return [key, "[redacted]"];
      }
      if (typeof value === "string") return [key, cleanText(value, 600)];
      return [key, value];
    }),
  );
}

export async function writeAuditLog(input: AuditLogInput) {
  if (!hasMongoConfig() && !hasAiDatabaseConfig()) return;

  try {
    const log = {
      action: cleanText(input.action, 120),
      status: input.status,
      actorId: cleanText(input.actorId, 160) || undefined,
      targetId: cleanText(input.targetId, 160) || undefined,
      ip: input.request ? getClientIp(input.request) : undefined,
      userAgent: cleanText(input.request?.headers.get("user-agent"), 500) || undefined,
      metadata: cleanMetadata(input.metadata),
      createdAt: new Date(),
    };
    const writes = [];
    if (hasMongoConfig()) {
      writes.push(
        getMongoDb().then((db) => db.collection("platform_logs").insertOne(log)),
      );
    }
    if (hasAiDatabaseConfig()) {
      writes.push(
        getAiDatabase().then((db) => db.collection("platform_logs").insertOne(log)),
      );
    }
    await Promise.allSettled(writes);
  } catch (error) {
    console.error("audit-log-failed", error);
  }
}
