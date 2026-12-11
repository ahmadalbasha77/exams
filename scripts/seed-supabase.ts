// تعبئة Supabase بالبيانات الأولية.
//   npm run seed:supabase              => الإعدادات + بنك الأسئلة (data/bank) — لقاعدة فاضية فقط
//   (لإضافة البنك لقاعدة فيها إعدادات استخدم: npm run bank:import)
//   npm run seed:supabase -- --students => + طلاب تجريبيين (كلمة السر 1234)
//   npm run seed:supabase -- --demo     => + طلاب واختبارات ومحاولات تجريبية
//   npm run seed:supabase -- --settings-only => صف الإعدادات (كلمة سر المعلم) فقط
//
// يتطلب SUPABASE_URL و SUPABASE_SECRET_KEY و TEACHER_INITIAL_PASSWORD في .env.local

import { createClient } from "@supabase/supabase-js";
import { buildSeed } from "../lib/data/seed";

process.loadEnvFile?.(".env.local");

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL و SUPABASE_SECRET_KEY مطلوبين في .env.local");
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false } });
const args = process.argv.slice(2);
const db = buildSeed();

async function insert(table: string, rows: object[]) {
  if (rows.length === 0) return;
  const { error } = await sb.from(table).insert(rows);
  if (error) throw new Error(`${table}: ${error.message}`);
  console.log(`✓ ${table}: ${rows.length}`);
}

async function main() {
  const s = db.settings;
  const { error } = await sb.from("settings").upsert({
    id: 1,
    platform_name: s.platformName,
    teacher_email: s.teacherEmail,
    teacher_password_hash: s.teacherPasswordHash,
    default_duration_minutes: s.defaultDurationMinutes,
    default_questions_per_lesson: s.defaultQuestionsPerLesson,
    retake_policy: s.retakePolicy,
  });
  if (error) throw new Error(`settings: ${error.message}`);
  console.log("✓ settings");
  if (args.includes("--settings-only")) return;

  await insert(
    "lessons",
    db.lessons.map((l) => ({ id: l.id, title: l.title, unit: l.unit, sort_order: l.sortOrder })),
  );
  await insert(
    "questions",
    db.questions.map((q) => ({
      id: q.id,
      lesson_id: q.lessonId,
      text: q.text,
      options: q.options,
      correct_index: q.correctIndex,
      explanation: q.explanation,
      created_at: q.createdAt,
    })),
  );
  if (!args.includes("--students") && !args.includes("--demo")) return;
  await insert(
    "students",
    db.students.map((st) => ({ id: st.id, full_name: st.fullName, gender: st.gender, password_hash: st.passwordHash })),
  );

  if (!args.includes("--demo")) return;
  await insert(
    "exams",
    db.exams.map((e) => ({
      id: e.id,
      title: e.title,
      starts_at: e.startsAt,
      ends_at: e.endsAt,
      duration_minutes: e.durationMinutes,
      lesson_ids: e.lessonIds,
      question_ids: e.questionIds,
      shuffle_options: e.shuffleOptions,
      show_review: e.showReview,
      published: e.published,
    })),
  );
  await insert(
    "attempts",
    db.attempts.map((a) => ({
      id: a.id,
      exam_id: a.examId,
      student_id: a.studentId,
      attempt_no: a.attemptNo,
      status: a.status,
      started_at: a.startedAt,
      deadline_at: a.deadlineAt,
      submitted_at: a.submittedAt,
      question_order: a.questionOrder,
      option_orders: a.optionOrders,
      answers: a.answers,
      answers_seq: a.answersSeq,
      score: a.score,
      total: a.total,
    })),
  );
}

main()
  .then(() => console.log("تمت التعبئة بنجاح"))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
