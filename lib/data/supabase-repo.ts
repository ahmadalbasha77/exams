// مصدر بيانات Supabase. يُستخدم على الخادم فقط مع المفتاح السري.
// للتفعيل: DATA_SOURCE=supabase + SUPABASE_URL + SUPABASE_SECRET_KEY في ملف .env.local

import { createClient, type PostgrestError, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_TEACHER_EMAIL } from "./teacher-email";
import { DataError } from "./errors";
import type { Repo } from "./repo";
import type { Attempt, Exam, Lesson, Question, Retake, Settings, Student } from "./types";

let client: SupabaseClient | null = null;

function sb(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL و SUPABASE_SECRET_KEY مطلوبان عند استخدام DATA_SOURCE=supabase");
  }
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

function fail(error: PostgrestError | null, what = "العملية"): never {
  if (error?.code === "23505") throw new DataError("duplicate", "القيمة موجودة مسبقاً");
  if (error?.code === "23503") throw new DataError("in_use", "لا يمكن الحذف لأن العنصر مستخدم");
  throw new DataError("unknown", `${what} فشلت: ${error?.message ?? "خطأ غير معروف"}`);
}

/** Supabase يرجّع 1000 صف كحد أقصى بكل طلب، فبنجيب الكل على دفعات */
async function fetchAll<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
): Promise<T[]> {
  const page = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += page) {
    const { data, error } = await build(from, from + page - 1);
    if (error) fail(error, "القراءة");
    out.push(...(data ?? []));
    if (!data || data.length < page) return out;
  }
}

// ---------------- تحويل الصفوف ----------------
/* eslint-disable @typescript-eslint/no-explicit-any */
const toSettings = (r: any): Settings => ({
  platformName: r.platform_name,
  teacherEmail: r.teacher_email ?? DEFAULT_TEACHER_EMAIL,
  teacherPasswordHash: r.teacher_password_hash,
  defaultDurationMinutes: r.default_duration_minutes,
  defaultQuestionsPerLesson: r.default_questions_per_lesson,
  retakePolicy: r.retake_policy,
  maleLinkCode: r.male_link_code,
  femaleLinkCode: r.female_link_code,
  showLeaderboard: r.show_leaderboard ?? true,
});
const fromSettings = (p: Partial<Settings>) =>
  strip({
    platform_name: p.platformName,
    teacher_email: p.teacherEmail,
    teacher_password_hash: p.teacherPasswordHash,
    default_duration_minutes: p.defaultDurationMinutes,
    default_questions_per_lesson: p.defaultQuestionsPerLesson,
    retake_policy: p.retakePolicy,
    show_leaderboard: p.showLeaderboard,
    male_link_code: p.maleLinkCode,
    female_link_code: p.femaleLinkCode,
  });

const toStudent = (r: any): Student => ({
  id: r.id,
  fullName: r.full_name,
  gender: r.gender,
  passwordHash: r.password_hash,
  passwordEnc: r.password_enc ?? null,
  active: r.active,
  notes: r.notes,
  createdAt: r.created_at,
});
const fromStudent = (p: Partial<Student>) =>
  strip({
    full_name: p.fullName?.trim(),
    gender: p.gender,
    password_hash: p.passwordHash,
    password_enc: p.passwordEnc,
    active: p.active,
    notes: p.notes,
  });

const toLesson = (r: any): Lesson => ({
  id: r.id,
  title: r.title,
  unit: r.unit,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
});
const fromLesson = (p: Partial<Lesson>) =>
  strip({ title: p.title?.trim(), unit: p.unit, sort_order: p.sortOrder });

const toQuestion = (r: any): Question => ({
  id: r.id,
  lessonId: r.lesson_id,
  text: r.text,
  options: r.options,
  correctIndex: r.correct_index,
  explanation: r.explanation,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
const fromQuestion = (p: Partial<Question>) =>
  strip({
    lesson_id: p.lessonId,
    text: p.text?.trim(),
    options: p.options,
    correct_index: p.correctIndex,
    explanation: p.explanation,
  });

const toExam = (r: any): Exam => ({
  id: r.id,
  title: r.title,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  durationMinutes: r.duration_minutes,
  lessonIds: r.lesson_ids ?? [],
  questionIds: r.question_ids ?? [],
  shuffleOptions: r.shuffle_options,
  showReview: r.show_review,
  published: r.published,
  createdAt: r.created_at,
});
const fromExam = (p: Partial<Exam>) =>
  strip({
    title: p.title?.trim(),
    starts_at: p.startsAt,
    ends_at: p.endsAt,
    duration_minutes: p.durationMinutes,
    lesson_ids: p.lessonIds,
    question_ids: p.questionIds,
    shuffle_options: p.shuffleOptions,
    show_review: p.showReview,
    published: p.published,
  });

const toAttempt = (r: any): Attempt => ({
  id: r.id,
  examId: r.exam_id,
  studentId: r.student_id,
  attemptNo: r.attempt_no,
  status: r.status,
  startedAt: r.started_at,
  deadlineAt: r.deadline_at,
  submittedAt: r.submitted_at,
  questionOrder: r.question_order,
  optionOrders: r.option_orders ?? {},
  answers: r.answers ?? {},
  answersSeq: r.answers_seq,
  score: r.score,
  total: r.total,
});
const fromAttempt = (p: Partial<Attempt>) =>
  strip({
    exam_id: p.examId,
    student_id: p.studentId,
    attempt_no: p.attemptNo,
    status: p.status,
    started_at: p.startedAt,
    deadline_at: p.deadlineAt,
    submitted_at: p.submittedAt,
    question_order: p.questionOrder,
    option_orders: p.optionOrders,
    answers: p.answers,
    answers_seq: p.answersSeq,
    score: p.score,
    total: p.total,
  });

const toRetake = (r: any): Retake => ({
  id: r.id,
  examId: r.exam_id,
  studentId: r.student_id,
  createdAt: r.created_at,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

/** حذف المفاتيح غير المعرّفة حتى ما ننسخ undefined فوق قيم موجودة */
function strip<T extends Record<string, unknown>>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

// ---------------- التطبيق ----------------
export const supabaseRepo: Repo = {
  async getSettings() {
    const { data, error } = await sb().from("settings").select("*").eq("id", 1).maybeSingle();
    if (error) fail(error, "قراءة الإعدادات");
    if (!data) throw new DataError("not_found", "جدول الإعدادات فارغ. شغّل: npm run seed:supabase -- --settings-only");
    return toSettings(data);
  },
  async updateSettings(patch) {
    const { data, error } = await sb()
      .from("settings")
      .update({ ...fromSettings(patch), updated_at: new Date().toISOString() })
      .eq("id", 1)
      .select()
      .single();
    if (error) fail(error, "حفظ الإعدادات");
    return toSettings(data);
  },

  async listStudents(filter) {
    const rows = await fetchAll((from, to) => {
      let q = sb().from("students").select("*").order("full_name").range(from, to);
      if (filter?.gender) q = q.eq("gender", filter.gender);
      if (filter?.activeOnly) q = q.eq("active", true);
      return q;
    });
    return rows.map(toStudent).sort((a, b) => a.fullName.localeCompare(b.fullName, "ar"));
  },
  async getStudent(id) {
    const { data, error } = await sb().from("students").select("*").eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toStudent(data) : null;
  },
  async createStudents(input) {
    if (input.length === 0) return [];
    const { data, error } = await sb().from("students").insert(input.map(fromStudent)).select();
    if (error) fail(error, "إضافة الطلاب");
    return data.map(toStudent);
  },
  async updateStudent(id, patch) {
    const { data, error } = await sb().from("students").update(fromStudent(patch)).eq("id", id).select().single();
    if (error) fail(error, "تعديل الطالب");
    return toStudent(data);
  },
  async deleteStudent(id) {
    const { error } = await sb().from("students").delete().eq("id", id);
    if (error) fail(error, "حذف الطالب");
  },

  async listLessons() {
    const { data, error } = await sb().from("lessons").select("*").order("sort_order").order("created_at");
    if (error) fail(error);
    return data.map(toLesson);
  },
  async getLesson(id) {
    const { data, error } = await sb().from("lessons").select("*").eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toLesson(data) : null;
  },
  async createLesson(input) {
    const { data, error } = await sb().from("lessons").insert(fromLesson(input)).select().single();
    if (error) fail(error, "إضافة الدرس");
    return toLesson(data);
  },
  async updateLesson(id, patch) {
    const { data, error } = await sb().from("lessons").update(fromLesson(patch)).eq("id", id).select().single();
    if (error) fail(error, "تعديل الدرس");
    return toLesson(data);
  },
  async deleteLesson(id) {
    const { error } = await sb().from("lessons").delete().eq("id", id);
    if (error) fail(error, "حذف الدرس");
  },

  async listQuestions(filter) {
    if (filter?.ids && filter.ids.length === 0) return [];
    if (filter?.lessonIds && filter.lessonIds.length === 0) return [];
    const rows = await fetchAll((from, to) => {
      let q = sb().from("questions").select("*").order("created_at").range(from, to);
      if (filter?.lessonId) q = q.eq("lesson_id", filter.lessonId);
      if (filter?.lessonIds) q = q.in("lesson_id", filter.lessonIds);
      if (filter?.ids) q = q.in("id", filter.ids);
      return q;
    });
    return rows.map(toQuestion);
  },
  async getQuestion(id) {
    const { data, error } = await sb().from("questions").select("*").eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toQuestion(data) : null;
  },
  async createQuestions(input) {
    if (input.length === 0) return [];
    const { data, error } = await sb().from("questions").insert(input.map(fromQuestion)).select();
    if (error) fail(error, "إضافة الأسئلة");
    return data.map(toQuestion);
  },
  async updateQuestion(id, patch) {
    const { data, error } = await sb()
      .from("questions")
      .update({ ...fromQuestion(patch), updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();
    if (error) fail(error, "تعديل السؤال");
    return toQuestion(data);
  },
  async deleteQuestion(id) {
    const { error } = await sb().from("questions").delete().eq("id", id);
    if (error) fail(error, "حذف السؤال");
  },
  async listExamsUsingQuestion(questionId) {
    const { data, error } = await sb().from("exams").select("*").contains("question_ids", [questionId]);
    if (error) fail(error);
    return data.map(toExam);
  },

  async listExams() {
    const rows = await fetchAll((from, to) =>
      sb().from("exams").select("*").order("starts_at", { ascending: false }).range(from, to),
    );
    return rows.map(toExam);
  },
  async getExam(id) {
    const { data, error } = await sb().from("exams").select("*").eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toExam(data) : null;
  },
  async createExam(input) {
    const { data, error } = await sb().from("exams").insert(fromExam(input)).select().single();
    if (error) fail(error, "إنشاء الاختبار");
    return toExam(data);
  },
  async updateExam(id, patch) {
    const { data, error } = await sb().from("exams").update(fromExam(patch)).eq("id", id).select().single();
    if (error) fail(error, "تعديل الاختبار");
    return toExam(data);
  },
  async deleteExam(id) {
    const { error } = await sb().from("exams").delete().eq("id", id);
    if (error) fail(error, "حذف الاختبار");
  },

  async listAttempts(filter) {
    const rows = await fetchAll((from, to) => {
      let q = sb().from("attempts").select("*").order("started_at").range(from, to);
      if (filter?.examId) q = q.eq("exam_id", filter.examId);
      if (filter?.studentId) q = q.eq("student_id", filter.studentId);
      return q;
    });
    return rows.map(toAttempt);
  },
  async getAttempt(id) {
    const { data, error } = await sb().from("attempts").select("*").eq("id", id).maybeSingle();
    if (error) fail(error);
    return data ? toAttempt(data) : null;
  },
  async createAttempt(input) {
    const { data, error } = await sb().from("attempts").insert(fromAttempt(input)).select().single();
    if (error) fail(error, "بدء المحاولة");
    return toAttempt(data);
  },
  async updateAttempt(id, patch) {
    const { data, error } = await sb().from("attempts").update(fromAttempt(patch)).eq("id", id).select().single();
    if (error) fail(error, "تحديث المحاولة");
    return toAttempt(data);
  },
  async saveAnswers(id, answers, seq) {
    const { data, error } = await sb()
      .from("attempts")
      .update({ answers, answers_seq: seq })
      .eq("id", id)
      .eq("status", "in_progress")
      .lt("answers_seq", seq)
      .select("id");
    if (error) fail(error, "حفظ الإجابات");
    return (data?.length ?? 0) > 0;
  },

  async listRetakes(filter) {
    let q = sb().from("retakes").select("*");
    if (filter?.examId) q = q.eq("exam_id", filter.examId);
    if (filter?.studentId) q = q.eq("student_id", filter.studentId);
    const { data, error } = await q;
    if (error) fail(error);
    return data.map(toRetake);
  },
  async createRetake(examId, studentId) {
    const { data, error } = await sb()
      .from("retakes")
      .insert({ exam_id: examId, student_id: studentId })
      .select()
      .single();
    if (error) fail(error, "السماح بالإعادة");
    return toRetake(data);
  },

  async loginAttempt(key, max, windowSeconds, lockSeconds) {
    const { data, error } = await sb().rpc("login_attempt", {
      p_key: key,
      p_max: max,
      p_window_s: windowSeconds,
      p_lock_s: lockSeconds,
    });
    if (error) fail(error, "فحص محاولات الدخول");
    return Number(data) || 0;
  },
  async loginReset(key) {
    const { error } = await sb().from("login_throttle").delete().eq("key", key);
    if (error) fail(error, "تصفير محاولات الدخول");
  },
};
