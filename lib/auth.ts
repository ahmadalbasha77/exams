import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { normalizeEmail } from "@/lib/data/teacher-email";
import { repo, type Gender, type Student } from "@/lib/data";

const STUDENT_COOKIE = "st_session";
const TEACHER_COOKIE = "t_session";

export function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET مطلوب (32 حرف على الأقل) في بيئة الإنتاج");
    }
    return new TextEncoder().encode("dev-only-secret-change-me-dev-only-secret");
  }
  return new TextEncoder().encode(s);
}

type Role = "student" | "teacher";

async function setSession(role: Role, sub: string, hours: number) {
  const token = await new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime(`${hours}h`)
    .sign(secret());
  (await cookies()).set(role === "student" ? STUDENT_COOKIE : TEACHER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: hours * 3600,
  });
}

async function readSession(role: Role): Promise<string | null> {
  const token = (await cookies()).get(role === "student" ? STUDENT_COOKIE : TEACHER_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload.role === role && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function clearSession(role: Role) {
  const jar = await cookies();
  jar.delete(role === "student" ? STUDENT_COOKIE : TEACHER_COOKIE);
  // تسجيل خروج المعلم بيلغي ثقة الجهاز كمان
  if (role === "teacher") jar.delete({ name: "t_device", path: "/teacher" });
}

// ---------------- الحماية من تخمين كلمات السر ----------------
// العدّاد بقاعدة البيانات (مش بذاكرة الخادم)، فبيضل شغّال على Vercel مع كل نسخ الخادم.
// المحاولة بتنحسب قبل فحص كلمة السر، فالطلبات المتوازية ما بتتجاوز الحد.
const LIMITS = {
  // لكل طالب: 5 محاولات كل 10 دقايق، وبعدها قفل 10 دقايق
  student: { max: 5, window: 600, lock: 600 },
  // لكل جهاز/شبكة (IP) على دخول الطلاب: 60 محاولة كل 10 دقايق (ما بيتصفّر بالدخول الناجح،
  // حتى ما حدا يستعمل حسابه ليصفّر العدّاد ويكمّل تخمين حسابات غيره)
  studentIp: { max: 60, window: 600, lock: 900 },
  // دخول المعلم لكل IP: 5 محاولات كل 10 دقايق
  teacherIp: { max: 5, window: 600, lock: 600 },
  // سقف عام لحساب المعلم من كل الأجهزة: 30 محاولة كل 10 دقايق، وقفل قصير
  teacherAll: { max: 30, window: 600, lock: 300 },
} as const;

async function clientIp(): Promise<string> {
  const h = await headers();
  // على Vercel: x-vercel-forwarded-for و x-real-ip بيحطهم Vercel نفسه (الزائر ما بيقدر يزوّرهم)
  const raw = h.get("x-vercel-forwarded-for") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for") ?? "unknown";
  return raw.split(",")[0].trim() || "unknown";
}

/** يسجّل المحاولة لكل المفاتيح، ويرجع أطول قفل (0 = مسموح) */
async function throttle(entries: { key: string; limit: (typeof LIMITS)[keyof typeof LIMITS] }[]): Promise<number> {
  const waits = await Promise.all(entries.map((e) => repo.loginAttempt(e.key, e.limit.max, e.limit.window, e.limit.lock)));
  return Math.max(0, ...waits);
}

const lockedMsg = (s: number) =>
  `محاولات كثيرة خاطئة. حاول مجدداً بعد ${s >= 120 ? `${Math.ceil(s / 60)} دقائق` : `${s} ثانية`}.`;

export type LoginResult = { ok: true } | { ok: false; error: string };

export async function loginStudent(
  studentId: string,
  password: string,
  expectedGender?: Gender,
): Promise<LoginResult> {
  const ip = await clientIp();
  const locked = await throttle([
    { key: `s:${studentId}`, limit: LIMITS.student },
    { key: `sip:${ip}`, limit: LIMITS.studentIp },
  ]);
  if (locked) return { ok: false, error: lockedMsg(locked) };
  const student = await repo.getStudent(studentId);
  if (
    !student ||
    !student.active ||
    (expectedGender && student.gender !== expectedGender) ||
    !(await bcrypt.compare(password, student.passwordHash))
  ) {
    return { ok: false, error: "الاسم أو كلمة السر غير صحيحة" };
  }
  await repo.loginReset(`s:${studentId}`);
  await setSession("student", student.id, 12);
  return { ok: true };
}

// جهاز المعلم الموثوق: كوكي موقّع (90 يوم) بيتحط بعد دخول ناجح، وبيخلّي المعلم يتجاوز السقف العام.
// مربوط ببصمة كلمة السر الحالية، فتغيير كلمة السر بيلغيه.
// (حتى لو حدا هاجم الحساب من أجهزة كثيرة، المعلم على جهازه ما بيتقفل برا).
const TEACHER_DEVICE_COOKIE = "t_device";

/** بصمة كلمة سر المعلم الحالية: لما تتغيّر كلمة السر، كل الأجهزة الموثوقة القديمة بتبطل */
const credentialMark = (passwordHash: string) => createHash("sha256").update(`device:${passwordHash}`).digest("hex").slice(0, 24);

async function isTrustedTeacherDevice(passwordHash: string): Promise<boolean> {
  const token = (await cookies()).get(TEACHER_DEVICE_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: "teacher-device" });
    return payload.role === "teacher-device" && payload.cm === credentialMark(passwordHash);
  } catch {
    return false;
  }
}

async function trustTeacherDevice(passwordHash: string) {
  const days = 90;
  const token = await new SignJWT({ role: "teacher-device", cm: credentialMark(passwordHash) })
    .setAudience("teacher-device")
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${days}d`)
    .sign(secret());
  (await cookies()).set(TEACHER_DEVICE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/teacher",
    maxAge: days * 86400,
  });
}

export async function loginTeacher(email: string, password: string): Promise<LoginResult> {
  const ip = await clientIp();
  // أول إشي حد الـIP؛ إذا مقفول ما منحسب المحاولة على السقف العام، فجهاز واحد ما بيقدر يقفل الحساب
  const ipLocked = await throttle([{ key: `t:${ip}`, limit: LIMITS.teacherIp }]);
  if (ipLocked) return { ok: false, error: lockedMsg(ipLocked) };
  const settings = await repo.getSettings();
  // السقف العام ما بينطبق على جهاز المعلم الموثوق (دخل قبل بكلمة السر الحالية)
  if (!(await isTrustedTeacherDevice(settings.teacherPasswordHash))) {
    const allLocked = await throttle([{ key: "t:all", limit: LIMITS.teacherAll }]);
    if (allLocked) return { ok: false, error: lockedMsg(allLocked) };
  }
  // نفحص كلمة السر دايماً حتى لو الإيميل غلط، وبنعطي نفس الرسالة، فما بيبيّن أي واحد فيهم الغلط
  const passwordOk = await bcrypt.compare(password, settings.teacherPasswordHash);
  const emailOk = normalizeEmail(email) === normalizeEmail(settings.teacherEmail);
  if (!passwordOk || !emailOk) {
    return { ok: false, error: "البريد الإلكتروني أو كلمة السر غير صحيحة" };
  }
  await Promise.all([repo.loginReset(`t:${ip}`), repo.loginReset("t:all")]);
  await setSession("teacher", "teacher", 24 * 7);
  await trustTeacherDevice(settings.teacherPasswordHash);
  return { ok: true };
}

export async function getStudent(): Promise<Student | null> {
  const id = await readSession("student");
  if (!id) return null;
  const s = await repo.getStudent(id);
  return s && s.active ? s : null;
}

/** للصفحات والإجراءات الخاصة بالطالب */
export async function requireStudent(): Promise<Student> {
  const s = await getStudent();
  if (!s) redirect("/login");
  return s;
}

export async function isTeacher(): Promise<boolean> {
  return (await readSession("teacher")) === "teacher";
}

/** للصفحات والإجراءات الخاصة بالمعلم */
export async function requireTeacher(): Promise<void> {
  if (!(await isTeacher())) redirect("/teacher/login");
}

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
