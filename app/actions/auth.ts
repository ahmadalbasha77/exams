"use server";

import { redirect } from "next/navigation";
import { clearSession, getStudent, loginStudent, loginTeacher } from "@/lib/auth";
import { genderForCode, linkPathFor } from "@/lib/login-links";

export type FormState = { error?: string; ok?: string } | undefined;

export async function studentLoginAction(_: FormState, form: FormData): Promise<FormState> {
  const studentId = String(form.get("studentId") ?? "");
  const password = String(form.get("password") ?? "");
  if (!studentId) return { error: "اختر اسمك من القائمة" };
  if (!password) return { error: "اكتب كلمة السر" };
  const gender = await genderForCode(String(form.get("code") ?? ""));
  if (!gender) return { error: "رابط الدخول غير صحيح. اطلب الرابط من المعلم." };
  const res = await loginStudent(studentId, password, gender);
  if (!res.ok) return { error: res.error };
  redirect("/student");
}

export async function teacherLoginAction(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "اكتب البريد الإلكتروني وكلمة السر" };
  const res = await loginTeacher(email, password);
  if (!res.ok) return { error: res.error };
  redirect("/teacher");
}

export async function studentLogoutAction() {
  const student = await getStudent();
  await clearSession("student");
  // يرجع لرابط جنسه حتى يقدر يدخل مرة ثانية
  redirect(student ? await linkPathFor(student.gender) : "/login");
}

export async function teacherLogoutAction() {
  await clearSession("teacher");
  redirect("/teacher/login");
}

/** صفحة الدخول العامة: الطالب بيلصق رابط الدخول أو رمزه، وبنوديه على صفحته */
export async function openLoginCodeAction(_: FormState, form: FormData): Promise<FormState> {
  const raw = String(form.get("code") ?? "").trim();
  if (!raw) return { error: "الصق رابط الدخول أو اكتب الرمز" };
  // بيقبل الرابط كامل (…/s/abc123) أو الرمز لحاله
  const code = (raw.match(/\/s\/([A-Za-z0-9_-]+)/)?.[1] ?? raw).replace(/[^A-Za-z0-9_-]/g, "");
  if (!code || !(await genderForCode(code))) {
    return { error: "الرابط أو الرمز غير صحيح. تأكد منه، أو اطلبه من المعلم." };
  }
  redirect(`/s/${code}`);
}
