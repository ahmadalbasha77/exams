"use server";

import { revalidatePath } from "next/cache";
import { isEmail, normalizeEmail } from "@/lib/data/teacher-email";
import { redirect } from "next/navigation";
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { hashPassword, requireTeacher } from "@/lib/auth";
import { openPassword, sealPassword } from "@/lib/secret-box";
import { DataError, repo, type Gender, type RetakePolicy } from "@/lib/data";
import { pickQuestions } from "@/lib/services/exams";
import { localToIso } from "@/lib/time";
import { newLinkCode } from "@/lib/data/link-code";

export type ActionState = { error?: string; ok?: string; passwords?: { name: string; password: string }[] } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const int = (f: FormData, k: string, def: number) => {
  const n = parseInt(str(f, k), 10);
  return Number.isFinite(n) ? n : def;
};
const gender = (v: string): Gender | null => (v === "male" || v === "female" ? v : null);
const refresh = () => revalidatePath("/teacher", "layout");
const errMsg = (e: unknown) => (e instanceof DataError ? e.message : "حدث خطأ غير متوقع، حاول مرة أخرى");

/** كلمة سر رقمية من 4 خانات */
const newPassword = () => String(randomInt(1000, 10000));

// =====================================================================
// الطلاب
// =====================================================================

export async function addStudentAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireTeacher();
  const name = str(f, "fullName");
  const g = gender(str(f, "gender"));
  const password = str(f, "password") || newPassword();
  if (!name) return { error: "اكتب اسم الطالب" };
  if (!g) return { error: "اختر الجنس" };
  try {
    await repo.createStudents([
      { fullName: name, gender: g, passwordHash: await hashPassword(password), passwordEnc: sealPassword(password) },
    ]);
  } catch (e) {
    return { error: errMsg(e) };
  }
  refresh();
  return { ok: `تمت إضافة ${name}`, passwords: [{ name, password }] };
}

export async function updateStudentAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireTeacher();
  const id = str(f, "id");
  const g = gender(str(f, "gender"));
  const name = str(f, "fullName");
  if (!name || !g) return { error: "الاسم والجنس مطلوبان" };
  try {
    await repo.updateStudent(id, {
      fullName: name,
      gender: g,
      active: f.get("active") === "on",
      notes: str(f, "notes") || null,
    });
  } catch (e) {
    return { error: errMsg(e) };
  }
  refresh();
  return { ok: "تم الحفظ" };
}

export async function resetStudentPasswordAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireTeacher();
  const id = str(f, "id");
  const student = await repo.getStudent(id);
  if (!student) return { error: "الطالب غير موجود" };
  const password = str(f, "password") || newPassword();
  await repo.updateStudent(id, { passwordHash: await hashPassword(password), passwordEnc: sealPassword(password) });
  return { ok: "تم تغيير كلمة السر", passwords: [{ name: student.fullName, password }] };
}

/** إظهار كلمة سر طالب للمعلم (بتنفك على الخادم، وبتنبعت بس لما يضغط الزر) */
export async function revealStudentPasswordAction(id: string): Promise<{ password?: string; error?: string }> {
  await requireTeacher();
  const student = await repo.getStudent(id);
  if (!student) return { error: "الطالب غير موجود" };
  const password = openPassword(student.passwordEnc);
  // نتأكد إنها لسا هي كلمة السر الفعلية، مش نسخة قديمة
  if (!password || !(await bcrypt.compare(password, student.passwordHash))) {
    return { error: "كلمة السر غير محفوظة. عيّن كلمة سر جديدة من ملف الطالب لتظهر هنا." };
  }
  return { password };
}

export async function deleteStudentAction(f: FormData) {
  await requireTeacher();
  await repo.deleteStudent(str(f, "id"));
  refresh();
  redirect("/teacher/students");
}

// =====================================================================
// الدروس والأسئلة
// =====================================================================

export async function saveLessonAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireTeacher();
  const id = str(f, "id");
  const title = str(f, "title");
  if (!title) return { error: "اكتب عنوان الدرس" };
  const data = { title, unit: str(f, "unit") || null, sortOrder: int(f, "sortOrder", 0) };
  try {
    if (id) await repo.updateLesson(id, data);
    else await repo.createLesson(data);
  } catch (e) {
    return { error: errMsg(e) };
  }
  refresh();
  return { ok: id ? "تم حفظ الدرس" : `تمت إضافة درس "${title}"` };
}

export async function deleteLessonAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireTeacher();
  try {
    await repo.deleteLesson(str(f, "id"));
  } catch (e) {
    return { error: errMsg(e) };
  }
  refresh();
  redirect("/teacher/lessons");
}

function readQuestion(f: FormData) {
  const options = [0, 1, 2, 3].map((i) => str(f, `option${i}`)) as [string, string, string, string];
  return {
    text: str(f, "text"),
    options,
    correctIndex: int(f, "correctIndex", -1),
    explanation: str(f, "explanation") || null,
  };
}

export async function saveQuestionAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireTeacher();
  const id = str(f, "id");
  const lessonId = str(f, "lessonId");
  const q = readQuestion(f);
  if (!q.text) return { error: "اكتب نص السؤال" };
  if (q.options.some((o) => !o)) return { error: "اكتب الخيارات الأربعة" };
  if (q.correctIndex < 0 || q.correctIndex > 3) return { error: "حدد الإجابة الصحيحة" };
  try {
    if (id) await repo.updateQuestion(id, { ...q, lessonId });
    else await repo.createQuestions([{ ...q, lessonId }]);
  } catch (e) {
    return { error: errMsg(e) };
  }
  refresh();
  return { ok: id ? "تم حفظ السؤال" : "تمت إضافة السؤال" };
}

export async function deleteQuestionAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireTeacher();
  const id = str(f, "id");
  const used = await repo.listExamsUsingQuestion(id);
  if (used.length > 0) {
    return { error: `السؤال مستخدم في: ${used.map((e) => e.title).join("، ")}. عدّله بدلاً من حذفه.` };
  }
  await repo.deleteQuestion(id);
  refresh();
  return { ok: "تم حذف السؤال" };
}

// =====================================================================
// الاختبارات
// =====================================================================

export async function saveExamAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireTeacher();
  const id = str(f, "id");
  const title = str(f, "title");
  const date = str(f, "date");
  const from = str(f, "from");
  const to = str(f, "to");
  const duration = int(f, "duration", 40);
  const lessonIds = f.getAll("lessonIds").map(String).filter(Boolean);
  const perLesson = int(f, "perLesson", 20);

  if (!title) return { error: "اكتب عنوان الاختبار" };
  if (!date || !from || !to) return { error: "حدد التاريخ ووقت البداية والنهاية" };
  const startsAt = localToIso(date, from);
  let endsAt = localToIso(date, to);
  // إذا وقت النهاية بعد منتصف الليل
  if (endsAt <= startsAt) endsAt = new Date(Date.parse(endsAt) + 86400000).toISOString();
  if (duration < 1 || duration > 600) return { error: "يجب أن تكون مدة الاختبار بين 1 و600 دقيقة" };
  if (lessonIds.length === 0) return { error: "اختر درساً واحداً على الأقل" };

  const existing = id ? await repo.getExam(id) : null;
  const hasAttempts = id ? (await repo.listAttempts({ examId: id })).length > 0 : false;
  const lessonsChanged =
    !existing ||
    existing.lessonIds.length !== lessonIds.length ||
    existing.lessonIds.some((l) => !lessonIds.includes(l)) ||
    f.get("repick") === "on";

  let questionIds = existing?.questionIds ?? [];
  if (lessonsChanged) {
    if (hasAttempts) return { error: "لا يمكن تغيير دروس اختبار قدّمه الطلاب. أنشئ اختباراً جديداً." };
    questionIds = await pickQuestions(lessonIds, perLesson, f.get("randomPick") === "on");
    if (questionIds.length === 0) return { error: "لا توجد أسئلة في الدروس المختارة بعد" };
  }

  const data = {
    title,
    startsAt,
    endsAt,
    durationMinutes: duration,
    lessonIds,
    questionIds,
    shuffleOptions: f.get("shuffleOptions") === "on",
    showReview: f.get("showReview") === "on",
    published: f.get("published") === "on",
  };
  let examId = id;
  try {
    if (id) await repo.updateExam(id, data);
    else examId = (await repo.createExam(data)).id;
  } catch (e) {
    return { error: errMsg(e) };
  }
  refresh();
  redirect(`/teacher/exams/${examId}`);
}

export async function togglePublishAction(f: FormData) {
  await requireTeacher();
  const id = str(f, "id");
  const exam = await repo.getExam(id);
  if (exam) await repo.updateExam(id, { published: !exam.published });
  refresh();
}

/** تمديد أو تعديل سريع لوقت الاختبار */
export async function quickTimeAction(f: FormData) {
  await requireTeacher();
  const id = str(f, "id");
  const exam = await repo.getExam(id);
  if (!exam) return;
  const kind = str(f, "kind");
  if (kind === "extend") {
    await repo.updateExam(id, { endsAt: new Date(Date.parse(exam.endsAt) + int(f, "minutes", 15) * 60000).toISOString() });
  } else if (kind === "openNow") {
    await repo.updateExam(id, { startsAt: new Date().toISOString(), published: true });
  } else if (kind === "closeNow") {
    await repo.updateExam(id, { endsAt: new Date().toISOString() });
  }
  refresh();
}

export async function deleteExamAction(f: FormData) {
  await requireTeacher();
  await repo.deleteExam(str(f, "id"));
  refresh();
  redirect("/teacher/exams");
}

export async function grantRetakeAction(f: FormData) {
  await requireTeacher();
  await repo.createRetake(str(f, "examId"), str(f, "studentId"));
  refresh();
}

// =====================================================================
// الإعدادات
// =====================================================================

export async function saveSettingsAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireTeacher();
  const policy = str(f, "retakePolicy") as RetakePolicy;
  if (!["first", "highest", "latest"].includes(policy)) return { error: "اختر طريقة احتساب الإعادة" };
  const name = str(f, "platformName");
  if (!name) return { error: "اكتب اسم المنصة" };
  await repo.updateSettings({
    platformName: name,
    defaultDurationMinutes: Math.min(600, Math.max(1, int(f, "defaultDuration", 40))),
    defaultQuestionsPerLesson: Math.min(200, Math.max(1, int(f, "defaultPerLesson", 20))),
    retakePolicy: policy,
    showLeaderboard: f.get("showLeaderboard") === "on",
  });
  revalidatePath("/", "layout");
  return { ok: "تم حفظ الإعدادات" };
}

/** تغيير رابط دخول الطلاب أو الطالبات (الرابط القديم بيبطل) */
export async function regenerateLinkAction(f: FormData) {
  await requireTeacher();
  const g = gender(str(f, "gender"));
  if (!g) return;
  await repo.updateSettings(g === "male" ? { maleLinkCode: newLinkCode() } : { femaleLinkCode: newLinkCode() });
  revalidatePath("/teacher/settings");
}

/** تغيير إيميل الدخول و/أو كلمة السر (يتطلب كلمة السر الحالية) */
export async function changeTeacherPasswordAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireTeacher();
  const current = str(f, "current");
  const email = normalizeEmail(str(f, "email"));
  const next = str(f, "next");
  const settings = await repo.getSettings();
  if (!(await bcrypt.compare(current, settings.teacherPasswordHash))) return { error: "كلمة السر الحالية غير صحيحة" };
  if (!isEmail(email)) return { error: "اكتب بريداً إلكترونياً صحيحاً" };
  const patch: { teacherEmail?: string; teacherPasswordHash?: string } = {};
  if (email !== settings.teacherEmail) patch.teacherEmail = email;
  if (next) {
    if (next.length < 8) return { error: "يجب ألا تقل كلمة السر الجديدة عن 8 أحرف" };
    if (next !== str(f, "confirm")) return { error: "تأكيد كلمة السر غير مطابق" };
    patch.teacherPasswordHash = await hashPassword(next);
  }
  if (!patch.teacherEmail && !patch.teacherPasswordHash) return { error: "لا يوجد تغيير لحفظه" };
  await repo.updateSettings(patch);
  revalidatePath("/teacher/settings");
  return { ok: patch.teacherPasswordHash ? "تم حفظ البريد الإلكتروني وكلمة السر" : "تم حفظ البريد الإلكتروني" };
}
