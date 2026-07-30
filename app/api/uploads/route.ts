import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../lib/security";
import { verifyAuthToken } from "../../../lib/server/serverAuth";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
]);

function cleanPathSegment(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 160) || "user";
}

function hasValidImageSignature(bytes: Buffer, mimeType: string) {
  if (mimeType === "image/jpeg") {
    return (
      bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    );
  }
  if (mimeType === "image/png") {
    return bytes
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP"
    );
  }
  if (mimeType === "image/gif") {
    const header = bytes.toString("ascii", 0, 6);
    return header === "GIF87a" || header === "GIF89a";
  }
  return false;
}

async function uploadToLocalPublicStorage(input: {
  ownerPath: string;
  purpose: string;
  filename: string;
  bytes: Buffer;
}) {
  const safePurpose = cleanPathSegment(input.purpose);
  const safeOwnerPath = cleanPathSegment(input.ownerPath);
  const uploadDir = path.join(
    process.cwd(),
    "public",
    "uploads",
    safePurpose,
    safeOwnerPath,
  );
  await mkdir(uploadDir, { recursive: true });
  await writeFile(path.join(uploadDir, input.filename), input.bytes);

  return {
    url: `/uploads/${safePurpose}/${safeOwnerPath}/${input.filename}`,
    storagePath: `public/uploads/${safePurpose}/${safeOwnerPath}/${input.filename}`,
  };
}

export async function POST(request: Request) {
  const blocked = checkRateLimit({
    key: `upload:feed:${getClientIp(request)}`,
    limit: 18,
    windowMs: 60_000,
  });
  if (blocked) {
    return NextResponse.json(
      { error: "Cok hizli gorsel yukleniyor. Biraz bekleyip tekrar dene." },
      { status: blocked.status },
    );
  }

  const suspicious = rejectSuspiciousRequest(request);
  if (suspicious) {
    return NextResponse.json(
      { error: "Istek reddedildi." },
      { status: suspicious.status },
    );
  }
  const auth = await verifyAuthToken(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("image");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Gorsel dosyasi gerekli." }, { status: 400 });
  }

  const extension = ALLOWED_IMAGE_TYPES.get(file.type);
  if (!extension) {
    return NextResponse.json(
      { error: "Sadece JPG, PNG, WEBP veya GIF yuklenebilir." },
      { status: 400 },
    );
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Gorsel en fazla 4 MB olabilir." },
      { status: 400 },
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!hasValidImageSignature(bytes, file.type)) {
    return NextResponse.json(
      { error: "Gorsel dosyasi dogrulanamadi." },
      { status: 400 },
    );
  }
  const rawPurpose = formData?.get("purpose");
  const purpose =
    rawPurpose === "profile" || rawPurpose === "landing" || rawPurpose === "community"
      ? rawPurpose
      : "feed";
  const filename = `${randomUUID()}.${extension}`;
  const ownerPath = cleanPathSegment(auth.uid);
  try {
    const uploaded = await uploadToLocalPublicStorage({
      ownerPath,
      purpose,
      filename,
      bytes,
    });
    return NextResponse.json({
      ...uploaded,
      provider: "local",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Gorsel yuklemesi tamamlanamadi.",
      },
      { status: 502 },
    );
  }
}
