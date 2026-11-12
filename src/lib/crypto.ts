import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const PREFIX = "enc:v1:";

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET wajib diisi untuk enkripsi kredensial.");
  return scryptSync(secret, "kasirku-credential-v1", 32);
}

/** Enkripsi kredensial gateway sebelum disimpan ke database. */
export function encryptSecret(plain: string) {
  if (!plain) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${Buffer.concat([iv, tag, encrypted]).toString("base64")}`;
}

/** Mendukung data lama yang masih plaintext (sebelum enkripsi diterapkan). */
export function decryptSecret(stored: string | null | undefined) {
  if (!stored) return "";
  if (!stored.startsWith(PREFIX)) return stored;
  try {
    const raw = Buffer.from(stored.slice(PREFIX.length), "base64");
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    throw new Error("Kredensial gateway tidak dapat dibaca. Periksa AUTH_SECRET.");
  }
}

export function maskSecret(value: string | null | undefined) {
  if (!value) return "";
  return "••••••••••••" + value.slice(-4);
}
