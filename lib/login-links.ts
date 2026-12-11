import "server-only";
import { repo, type Gender } from "@/lib/data";

/** يحدد الجنس من رمز الرابط، أو null إذا الرمز غير صحيح */
export async function genderForCode(code: string): Promise<Gender | null> {
  const s = await repo.getSettings();
  if (code === s.maleLinkCode) return "male";
  if (code === s.femaleLinkCode) return "female";
  return null;
}

export async function linkPathFor(gender: Gender): Promise<string> {
  const s = await repo.getSettings();
  return `/s/${gender === "male" ? s.maleLinkCode : s.femaleLinkCode}`;
}
