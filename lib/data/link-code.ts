import { randomBytes } from "node:crypto";

/** رمز عشوائي لرابط الدخول (12 حرف/رقم صغير) */
export function newLinkCode(): string {
  return randomBytes(6).toString("hex");
}

export const isLinkCode = (s: string) => /^[a-z0-9]{8,32}$/.test(s);
