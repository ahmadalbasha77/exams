import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { normalizeEmail } from "@/lib/data/teacher-email";
import { repo, type Gender, type Student } from "@/lib/data";

const STUDENT_COOKIE = "st_session";
const TEACHER_COOKIE = "t_session";

function secret(): Uint8Array {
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
  (await cookies()).delete(role === "student" ? STUDENT_COOKIE : TEACHER_COOKIE);
}

// ---------------- حماية بسيطة من تخمين كلمات السر ----------------
// ملاحظة: الذاكرة محلية لكل نسخة من الخادم؛ كافية كحماية أساسية.
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILS = 5;
const LOCK_MS = 60_000;

function isLocked(key: string): number {
  const f = failures.get(key);
  if (f && f.until > Date.now()) return Math.ceil((f.until - Date.now()) / 1000);
  return 0;
}
function recordFail(key: string) {
  const f = failures.get(key) ?? { count: 0, until: 0 };
  f.count++;
  if (f.count >= MAX_FAILS) {
    f.until = Date.now() + LOCK_MS;
    f.count = 0;
  }
  failures.set(key, f);
}

export type LoginResult = { ok: true } | { ok: false; error: string };

export async function loginStudent(
  studentId: string,
  password: string,
  expectedGender?: Gender,
): Promise<LoginResult> {
  const locked = isLocked(`s:${studentId}`);
  if (locked) return { ok: false, error: `محاولات كثيرة خاطئة. حاول بعد ${locked} ثانية.` };
  const student = await repo.getStudent(studentId);
  if (
    !student ||
    !student.active ||
    (expectedGender && student.gender !== expectedGender) ||
    !(await bcrypt.compare(password, student.passwordHash))
  ) {
    recordFail(`s:${studentId}`);
    return { ok: false, error: "الاسم أو كلمة السر غير صحيحة" };
  }
  failures.delete(`s:${studentId}`);
  await setSession("student", student.id, 12);
  return { ok: true };
}

export async function loginTeacher(email: string, password: string): Promise<LoginResult> {
  const locked = isLocked("teacher");
  if (locked) return { ok: false, error: `محاولات كثيرة خاطئة. حاول بعد ${locked} ثانية.` };
  const settings = await repo.getSettings();
  // نفحص كلمة السر دايماً حتى لو الإيميل غلط، وبنعطي نفس الرسالة، فما بيبيّن أي واحد فيهم الغلط
  const passwordOk = await bcrypt.compare(password, settings.teacherPasswordHash);
  const emailOk = normalizeEmail(email) === normalizeEmail(settings.teacherEmail);
  if (!passwordOk || !emailOk) {
    recordFail("teacher");
    return { ok: false, error: "الإيميل أو كلمة السر غير صحيحة" };
  }
  failures.delete("teacher");
  await setSession("teacher", "teacher", 24 * 7);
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
