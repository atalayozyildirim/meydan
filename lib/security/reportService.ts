import { ObjectId } from "mongodb";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { ApiError } from "../feedService/feedService";
import { checkRateLimit, getClientIp, rejectSuspiciousRequest } from ".";
import { verifyAuthToken } from "../server/serverAuth";
import { cleanPlainText } from "./xss";

export type Report = {
  _id?: ObjectId;
  id?: string;
  type: "feed" | "match";
  reporterId: string;
  reporterName: string;
  reportedUserId?: string;
  reportedName?: string;
  targetId?: string;
  targetText?: string;
  reason: string;
  reporterIp: string;
  userAgent?: string;
  createdAt: Date;
  status: "open" | "reviewed";
};

const localReports: Report[] = [];

function cleanText(value: unknown, max = 500) {
  return cleanPlainText(value, max);
}

export function serializeReport(report: Report) {
  return {
    id: report._id?.toString() ?? report.id,
    type: report.type,
    reporterId: report.reporterId,
    reporterName: report.reporterName,
    reportedUserId: report.reportedUserId,
    reportedName: report.reportedName,
    targetId: report.targetId,
    targetText: report.targetText,
    reason: report.reason,
    reporterIp: report.reporterIp,
    userAgent: report.userAgent,
    createdAt: report.createdAt.toISOString(),
    status: report.status,
  };
}

export async function listReports() {
  if (!hasMongoConfig()) {
    return {
      configured: false,
      reports: localReports
        .sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime())
        .map(serializeReport),
    };
  }

  const db = await getMongoDb();
  const reports = await db
    .collection<Report>("reports")
    .find({})
    .sort({ createdAt: -1 })
    .limit(100)
    .maxTimeMS(1600)
    .toArray();

  return {
    configured: true,
    reports: reports.map(serializeReport),
  };
}

export async function createReport(input: {
  type?: string;
  reporterId?: string;
  reporterName?: string;
  reportedUserId?: string;
  reportedName?: string;
  targetId?: string;
  targetText?: string;
  reason?: string;
  request?: Request;
}) {
  const rejected = input.request ? rejectSuspiciousRequest(input.request, input) : null;
  if (rejected) throw new ApiError("Istek reddedildi.", rejected.status);

  const type = cleanText(input.type) as Report["type"];
  const reporterId = cleanText(input.reporterId);
  const reporterName = cleanText(input.reporterName);
  const reportedUserId = cleanText(input.reportedUserId);
  const reportedName = cleanText(input.reportedName);
  const targetId = cleanText(input.targetId);
  const targetText = cleanText(input.targetText, 800);
  const reason = cleanText(input.reason, 500);

  if (!["feed", "match"].includes(type) || !reporterId || !reporterName) {
    throw new ApiError("Sikayet tipi ve sikayet eden kullanici gerekli.");
  }
  if (!input.request) throw new ApiError("Oturum tokeni gerekli.", 401);
  const auth = await verifyAuthToken(input.request);
  if (!auth.ok) throw new ApiError(auth.error, auth.status);
  if (auth.uid !== reporterId) {
    throw new ApiError("Bu sikayet farkli kullanici adina gonderilemez.", 403);
  }
  if (reason.length < 6) throw new ApiError("Sikayet aciklamasi gerekli.");

  if (input.request) {
    const rateLimited = checkRateLimit({
      key: `report:${getClientIp(input.request)}:${reporterId}`,
      limit: 12,
      windowMs: 60_000,
    });
    if (rateLimited) {
      throw new ApiError(
        "Cok hizli istek gonderildi. Biraz bekleyip tekrar dene.",
        rateLimited.status,
      );
    }
  }

  const report: Report = {
    id: crypto.randomUUID(),
    type,
    reporterId,
    reporterName,
    reportedUserId: reportedUserId || undefined,
    reportedName: reportedName || undefined,
    targetId: targetId || undefined,
    targetText: targetText || undefined,
    reason,
    reporterIp: input.request ? getClientIp(input.request) : "graphql",
    userAgent: input.request?.headers.get("user-agent") ?? undefined,
    createdAt: new Date(),
    status: "open",
  };

  if (!hasMongoConfig()) {
    localReports.unshift(report);
    return { configured: false, report: serializeReport(report) };
  }

  const db = await getMongoDb();
  const result = await db.collection<Report>("reports").insertOne(report);
  return {
    configured: true,
    report: serializeReport({ ...report, _id: result.insertedId }),
  };
}

export async function deleteReport(input: { id?: string }) {
  const id = cleanText(input.id, 80);
  if (!id) throw new ApiError("Sikayet id gerekli.");

  if (!hasMongoConfig()) {
    const index = localReports.findIndex((report) => report.id === id);
    if (index >= 0) localReports.splice(index, 1);
    return { configured: false, ok: true };
  }

  if (!ObjectId.isValid(id)) throw new ApiError("Gecersiz sikayet id.", 400);
  const db = await getMongoDb();
  await db.collection<Report>("reports").deleteOne({ _id: new ObjectId(id) });
  return { configured: true, ok: true };
}
