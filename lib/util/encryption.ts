import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

function getEncryptionKey() {
  const secret =
    process.env.PLATFORM_TOKEN_ENCRYPTION_KEY ?? process.env.TC_IDENTITY_ENCRYPTION_KEY;
  if (!secret) return null;

  // Env'deki key hangi formatta olursa olsun 32 byte AES key'e indiriyoruz.
  // Production'da uzun, rastgele ve sadece server'da duran bir secret kullanilmali.
  return createHash("sha256").update(secret).digest();
}

export type EncryptedText = {
  algorithm: "aes-256-gcm";
  iv: string;
  tag: string;
  value: string;
};

export function encryptSensitiveText(value: string): EncryptedText {
  const key = getEncryptionKey();
  if (!key) {
    throw new Error("TC_IDENTITY_ENCRYPTION_KEY is required.");
  }

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    algorithm: "aes-256-gcm",
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    value: encrypted.toString("base64"),
  };
}

export function decryptSensitiveText(payload: EncryptedText) {
  const key = getEncryptionKey();
  if (!key) {
    throw new Error(
      "PLATFORM_TOKEN_ENCRYPTION_KEY or TC_IDENTITY_ENCRYPTION_KEY is required.",
    );
  }
  if (payload.algorithm !== "aes-256-gcm") {
    throw new Error("Unsupported encryption algorithm.");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(payload.iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(payload.tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(payload.value, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
