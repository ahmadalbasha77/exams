import "server-only";
import { randomInt } from "node:crypto";
import { repo, DataError, type Attempt, type Exam, type Question, type Retake, type RetakePolicy } from "@/lib/data";

/** مهلة إضافية بالثواني لقبول الحفظ بعد انتهاء الوقت (تأخير الشبكة) */
const GRACE_SECONDS = 20;

export type ExamPhase = "draft" | "upcoming" | "open" | "closed";

export function examPhase(exam: Exam, now = Date.now()): ExamPhase {
  if (!exam.published) return "draft";
  if (now < Date.parse(exam.startsAt)) return "upcoming";
  if (now > Date.parse(exam.endsAt)) return "closed";
  return "open";
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function grade(attempt: Pick<Attempt, "questionOrder" | "answers">, questions: Map<string, Question>) {
  let score = 0;
  for (const qid of attempt.questionOrder) {
    const q = questions.get(qid);
    if (q && attempt.answers[qid] === q.correctIndex) score++;
  }
  return score;
}

export const percent = (a: Pick<Attempt, "score" | "total">) =>
  a.total > 0 ? Math.round(((a.score ?? 0) / a.total) * 1000) / 10 : 0;

/** المحاولة المعتمدة حسب سياسة الإعادة */
export function officialAttempt(attempts: Attempt[], policy: RetakePolicy): Attempt | null {
  const done = attempts.filter((a) => a.status === "submitted").sort((a, b) => a.attemptNo - b.attemptNo);
  if (done.length === 0) return null;
  if (policy === "first") return done[0];
  if (policy === "latest") return done[done.length - 1];
  return done.reduce((best, a) => ((a.score ?? 0) > (best.score ?? 0) ? a : best));
}

export interface StudentExamState {
  exam: Exam;
  phase: ExamPhase;
  attempts: Attempt[];
  allowedAttempts: number;
  inProgress: Attempt | null;
  canStart: boolean;
  official: Attempt | null;
}

export function studentExamState(
  exam: Exam,
  attempts: Attempt[],
  retakes: Retake[],
  policy: RetakePolicy,
  now = Date.now(),
): StudentExamState {
  const mine = attempts.filter((a) => a.examId === exam.id);
  const allowedAttempts = 1 + retakes.filter((r) => r.examId === exam.id).length;
  const inProgress = mine.find((a) => a.status === "in_progress" && !isExpired(a, now)) ?? null;
  const phase = examPhase(exam, now);
  return {
    exam,
    phase,
    attempts: mine,
    allowedAttempts,
    inProgress,
    canStart: phase === "open" && !inProgress && mine.length < allowedAttempts && exam.questionIds.length > 0,
    official: officialAttempt(mine, policy),
  };
}

/**
 * مراجعة الإجابات (الصح والغلط) تفتح للطالب فور تسليم محاولته، إذا المعلم مفعّلها للاختبار.
 * (قرار المعلم 2026-12-11: المراجعة فورية بدل ما تستنى إغلاق الاختبار)
 */
export function reviewOpen(exam: Exam) {
  return exam.showReview;
}

export const isExpired = (a: Attempt, now = Date.now()) =>
  now > Date.parse(a.deadlineAt) + GRACE_SECONDS * 1000;

/** يصحح المحاولة ويغلقها */
async function finalize(attempt: Attempt): Promise<Attempt> {
  if (attempt.status === "submitted") return attempt;
  const qs = await repo.listQuestions({ ids: attempt.questionOrder });
  const score = grade(attempt, new Map(qs.map((q) => [q.id, q])));
  const submittedAt = new Date(Math.min(Date.now(), Date.parse(attempt.deadlineAt))).toISOString();
  return repo.updateAttempt(attempt.id, { status: "submitted", score, submittedAt });
}

/** يغلق أي محاولات انتهى وقتها (يُستدعى عند فتح الصفحات) */
export async function closeExpired(attempts: Attempt[]): Promise<Attempt[]> {
  return Promise.all(attempts.map((a) => (a.status === "in_progress" && isExpired(a) ? finalize(a) : a)));
}

export class ExamError extends Error {}

export async function startAttempt(studentId: string, examId: string): Promise<Attempt> {
  const exam = await repo.getExam(examId);
  if (!exam) throw new ExamError("الاختبار غير موجود");
  const [settings, attempts, retakes] = await Promise.all([
    repo.getSettings(),
    closeExpired(await repo.listAttempts({ examId, studentId })),
    repo.listRetakes({ examId, studentId }),
  ]);
  const state = studentExamState(exam, attempts, retakes, settings.retakePolicy);
  if (state.inProgress) return state.inProgress;
  if (state.phase === "upcoming") throw new ExamError("الاختبار لم يبدأ بعد");
  if (state.phase !== "open") throw new ExamError("الاختبار غير متاح حالياً");
  if (!state.canStart) throw new ExamError("لقد قدمت هذا الاختبار. إعادة المحاولة تحتاج موافقة المعلم.");

  // الأسئلة الموجودة فعلاً (لو انحذف سؤال من البنك)
  const questions = await repo.listQuestions({ ids: exam.questionIds });
  const ids = exam.questionIds.filter((id) => questions.some((q) => q.id === id));
  const order = shuffle(ids);
  const now = Date.now();
  const deadline = Math.min(now + exam.durationMinutes * 60_000, Date.parse(exam.endsAt));

  try {
    return await repo.createAttempt({
      examId,
      studentId,
      attemptNo: attempts.length + 1,
      status: "in_progress",
      startedAt: new Date(now).toISOString(),
      deadlineAt: new Date(deadline).toISOString(),
      submittedAt: null,
      questionOrder: order,
      optionOrders: Object.fromEntries(
        order.map((id) => [id, exam.shuffleOptions ? shuffle([0, 1, 2, 3]) : [0, 1, 2, 3]]),
      ),
      answers: {},
      answersSeq: 0,
      score: null,
      total: order.length,
    });
  } catch (e) {
    // ضغطتين بنفس اللحظة: نرجع المحاولة اللي انعملت
    if (e instanceof DataError && e.code === "duplicate") {
      const again = await repo.listAttempts({ examId, studentId });
      const open = again.find((a) => a.status === "in_progress");
      if (open) return open;
    }
    throw e;
  }
}

async function ownAttempt(attemptId: string, studentId: string): Promise<Attempt> {
  const a = await repo.getAttempt(attemptId);
  if (!a || a.studentId !== studentId) throw new ExamError("المحاولة غير موجودة");
  return a;
}

function cleanAnswers(attempt: Attempt, answers: Record<string, number>) {
  const out: Record<string, number> = {};
  for (const qid of attempt.questionOrder) {
    const v = answers[qid];
    if (Number.isInteger(v) && v >= 0 && v <= 3) out[qid] = v;
  }
  return out;
}

export async function saveAnswers(
  attemptId: string,
  studentId: string,
  answers: Record<string, number>,
  seq: number,
): Promise<{ ok: boolean; expired?: boolean }> {
  const a = await ownAttempt(attemptId, studentId);
  if (a.status !== "in_progress") return { ok: false, expired: true };
  if (isExpired(a)) {
    await finalize(a);
    return { ok: false, expired: true };
  }
  await repo.saveAnswers(a.id, cleanAnswers(a, answers), seq);
  return { ok: true };
}

export async function submitAttempt(
  attemptId: string,
  studentId: string,
  answers: Record<string, number>,
  seq: number,
): Promise<Attempt> {
  let a = await ownAttempt(attemptId, studentId);
  if (a.status === "submitted") return a;
  if (!isExpired(a)) {
    await repo.saveAnswers(a.id, cleanAnswers(a, answers), seq);
    a = (await repo.getAttempt(a.id))!;
  }
  return finalize(a);
}

/** تحميل المحاولة للطالب مع إغلاقها تلقائياً إذا انتهى الوقت */
export async function loadOwnAttempt(attemptId: string, studentId: string) {
  const a = await ownAttempt(attemptId, studentId);
  const [attempt] = await closeExpired([a]);
  const exam = await repo.getExam(attempt.examId);
  if (!exam) throw new ExamError("الاختبار غير موجود");
  const questions = await repo.listQuestions({ ids: attempt.questionOrder });
  return { attempt, exam, questions: new Map(questions.map((q) => [q.id, q])) };
}

/** الأسئلة بصيغة آمنة للمتصفح (بدون الإجابة الصحيحة) */
export interface ClientQuestion {
  id: string;
  text: string;
  /** الخيارات بالترتيب المعروض، مع رقم الخيار الأصلي */
  options: { index: number; text: string }[];
}

export function toClientQuestions(attempt: Attempt, questions: Map<string, Question>): ClientQuestion[] {
  return attempt.questionOrder
    .map((id) => questions.get(id))
    .filter((q): q is Question => !!q)
    .map((q) => ({
      id: q.id,
      text: q.text,
      options: (attempt.optionOrders[q.id] ?? [0, 1, 2, 3]).map((i) => ({ index: i, text: q.options[i] })),
    }));
}

/** يختار أسئلة الاختبار: أول N سؤال من كل درس (أو عشوائياً) */
export async function pickQuestions(lessonIds: string[], perLesson: number, random: boolean): Promise<string[]> {
  const all = await repo.listQuestions({ lessonIds });
  return lessonIds.flatMap((lid) => {
    const list = all.filter((q) => q.lessonId === lid);
    return (random ? shuffle(list) : list).slice(0, perLesson).map((q) => q.id);
  });
}

/** للمعلم: أي محاولة مع الطالب والاختبار والأسئلة ومحاولاته الثانية بنفس الاختبار */
export async function loadAttemptForTeacher(attemptId: string) {
  const a = await repo.getAttempt(attemptId);
  if (!a) throw new ExamError("المحاولة غير موجودة");
  const [attempt] = await closeExpired([a]);
  const [exam, student, questions, siblings, settings] = await Promise.all([
    repo.getExam(attempt.examId),
    repo.getStudent(attempt.studentId),
    repo.listQuestions({ ids: attempt.questionOrder }),
    repo.listAttempts({ examId: attempt.examId, studentId: attempt.studentId }),
    repo.getSettings(),
  ]);
  if (!exam || !student) throw new ExamError("المحاولة غير موجودة");
  const official = officialAttempt(siblings, settings.retakePolicy);
  return {
    attempt,
    exam,
    student,
    questions: new Map(questions.map((q) => [q.id, q])),
    siblings: siblings.sort((x, y) => x.attemptNo - y.attemptNo),
    officialId: official?.id ?? null,
  };
}
