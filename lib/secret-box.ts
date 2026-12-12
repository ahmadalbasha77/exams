import "server-only";
import { secret } from "./auth";
import { openWith, sealWith } from "./password-box";

// كلمات سر الطلاب المشفّرة حتى يقدر المعلم يعرضها. المفتاح مشتق من SESSION_SECRET ومش محفوظ بقاعدة البيانات.
// تغيير SESSION_SECRET بيخلّي النسخ القديمة ما تنفك (الدخول نفسه ما بيتأثر لأنه على bcrypt).
export const sealPassword = (plain: string) => sealWith(secret(), plain);
export const openPassword = (sealed: string | null | undefined) => openWith(secret(), sealed);
