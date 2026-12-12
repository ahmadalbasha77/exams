import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

// تشفير كلمات سر الطلاب (AES-256-GCM) بمفتاح مشتق من SESSION_SECRET.
// ملف مستقل بدون server-only حتى تستخدمه السكربتات كمان؛ الموقع بيستخدمه عبر lib/secret-box.ts.

const VERSION = "v1";
const derive = (secret: Uint8Array) => Buffer.from(hkdfSync("sha256", secret, "", "rusukh/student-password/v1", 32));

export function sealWith(secret: Uint8Array, plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", derive(secret), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `${VERSION}:${Buffer.concat([iv, c.getAuthTag(), body]).toString("base64")}`;
}

/** بيرجّع null إذا النسخة تالفة أو انشفّرت بمفتاح ثاني */
export function openWith(secret: Uint8Array, sealed: string | null | undefined): string | null {
  if (!sealed?.startsWith(`${VERSION}:`)) return null;
  try {
    const raw = Buffer.from(sealed.slice(VERSION.length + 1), "base64");
    const d = createDecipheriv("aes-256-gcm", derive(secret), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
