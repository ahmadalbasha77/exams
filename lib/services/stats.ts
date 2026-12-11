import "server-only";
import { repo, type Attempt, type Exam, type Gender, type Lesson, type Question, type Student } from "@/lib/data";
import { closeExpired, examPhase, officialAttempt, percent } from "./exams";

export const round1 = (n: number) => Math.round(n * 10) / 10;
export const avg = (xs: number[]) => (xs.length ? round1(xs.reduce((s, x) => s + x, 0) / xs.length) : null);

/** ترتيب تنافسي: 1، 2، 2، 4 */
function rankBy<T>(rows: T[], score: (r: T) => number | null): Map<T, number> {
  const sorted = rows.filter((r) => score(r) !== null).sort((a, b) => score(b)! - score(a)!);
  const ranks = new Map<T, number>();
  sorted.forEach((r, i) => {
    const prev = sorted[i - 1];
    ranks.set(r, prev && score(prev) === score(r) ? ranks.get(prev)! : i + 1);
  });
  return ranks;
}

export interface ExamResultRow {
  student: Student;
  status: "submitted" | "in_progress" | "absent";
  official: Attempt | null;
  attempts: Attempt[];
  allowedAttempts: number;
  score: number | null;
  total: number | null;
  percent: number | null;
  rank: number | null;
  durationMs: number | null;
}

export async function examResults(examId: string) {
  const exam = await repo.getExam(examId);
  if (!exam) return null;
  const [settings, students, attemptsRaw, retakes] = await Promise.all([
    repo.getSettings(),
    repo.listStudents(),
    repo.listAttempts({ examId }),
    repo.listRetakes({ examId }),
  ]);
  const attempts = await closeExpired(attemptsRaw);

  const rows: ExamResultRow[] = students
    .filter((s) => s.active || attempts.some((a) => a.studentId === s.id))
    .map((student) => {
      const mine = attempts.filter((a) => a.studentId === student.id);
      const official = officialAttempt(mine, settings.retakePolicy);
      const inProgress = mine.some((a) => a.status === "in_progress");
      return {
        student,
        status: official ? "submitted" : inProgress ? "in_progress" : "absent",
        official,
        attempts: mine,
        allowedAttempts: 1 + retakes.filter((r) => r.studentId === student.id).length,
        score: official?.score ?? null,
        total: official?.total ?? null,
        percent: official ? percent(official) : null,
        rank: null,
        durationMs: official?.submittedAt ? Date.parse(official.submittedAt) - Date.parse(official.startedAt) : null,
      };
    });

  const ranks = rankBy(rows, (r) => r.percent);
  rows.forEach((r) => (r.rank = ranks.get(r) ?? null));
  rows.sort(
    (a, b) =>
      (a.rank ?? 9999) - (b.rank ?? 9999) ||
      (a.durationMs ?? 0) - (b.durationMs ?? 0) ||
      a.student.fullName.localeCompare(b.student.fullName, "ar"),
  );

  // تحليل الأسئلة: نسبة الإجابة الصحيحة لكل سؤال
  const questions = await repo.listQuestions({ ids: exam.questionIds });
  const officials = rows.map((r) => r.official).filter((a): a is Attempt => !!a);
  const questionStats = questions
    .map((q) => {
      const answered = officials.filter((a) => a.questionOrder.includes(q.id));
      const correct = answered.filter((a) => a.answers[q.id] === q.correctIndex).length;
      return { question: q, answered: answered.length, correct, rate: answered.length ? correct / answered.length : null };
    })
    .sort((a, b) => (a.rate ?? 1) - (b.rate ?? 1));

  const submitted = rows.filter((r) => r.status === "submitted");
  const byGender = (g: Gender) => rows.filter((r) => r.student.gender === g);
  return {
    exam,
    phase: examPhase(exam),
    rows,
    questionStats,
    summary: {
      total: rows.length,
      submitted: submitted.length,
      inProgress: rows.filter((r) => r.status === "in_progress").length,
      absent: rows.filter((r) => r.status === "absent").length,
      average: avg(submitted.map((r) => r.percent!)),
      highest: submitted.length ? Math.max(...submitted.map((r) => r.percent!)) : null,
      lowest: submitted.length ? Math.min(...submitted.map((r) => r.percent!)) : null,
      male: { total: byGender("male").length, submitted: byGender("male").filter((r) => r.official).length },
      female: { total: byGender("female").length, submitted: byGender("female").filter((r) => r.official).length },
    },
  };
}

export interface LessonMastery {
  lesson: Lesson;
  answered: number;
  correct: number;
  rate: number;
}

export interface ProfileExamRow {
  exam: Exam;
  official: Attempt | null;
  attemptsCount: number;
  percent: number | null;
  rank: number | null;
  participants: number;
  classAverage: number | null;
}

export async function studentProfile(studentId: string) {
  const student = await repo.getStudent(studentId);
  if (!student) return null;
  const [settings, exams, allAttemptsRaw, lessons] = await Promise.all([
    repo.getSettings(),
    repo.listExams(),
    repo.listAttempts(),
    repo.listLessons(),
  ]);
  const allAttempts = await closeExpired(allAttemptsRaw.filter((a) => a.status === "in_progress")).then((closed) => {
    const map = new Map(closed.map((a) => [a.id, a]));
    return allAttemptsRaw.map((a) => map.get(a.id) ?? a);
  });

  // الاختبارات المنتهية + المفتوحة اللي قدّمها الطالب (المفتوح ما بنعتبره غياب لسا)
  const pastExams = exams
    .filter(
      (e) =>
        e.published &&
        (examPhase(e) === "closed" ||
          (examPhase(e) === "open" &&
            allAttemptsRaw.some((a) => a.examId === e.id && a.studentId === studentId && a.status === "submitted"))),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const history: ProfileExamRow[] = pastExams.map((exam) => {
    const examAttempts = allAttempts.filter((a) => a.examId === exam.id);
    // المحاولة المعتمدة لكل طالب في هذا الاختبار
    const byStudent = new Map<string, Attempt>();
    for (const sid of new Set(examAttempts.map((a) => a.studentId))) {
      const off = officialAttempt(
        examAttempts.filter((a) => a.studentId === sid),
        settings.retakePolicy,
      );
      if (off) byStudent.set(sid, off);
    }
    const entries = [...byStudent.values()];
    const ranks = rankBy(entries, (a) => percent(a));
    const official = byStudent.get(studentId) ?? null;
    return {
      exam,
      official,
      attemptsCount: examAttempts.filter((a) => a.studentId === studentId).length,
      percent: official ? percent(official) : null,
      rank: official ? (ranks.get(official) ?? null) : null,
      participants: entries.length,
      classAverage: avg(entries.map(percent)),
    };
  });

  // الإتقان حسب الدرس من كل المحاولات المعتمدة
  const officials = history.map((h) => h.official).filter((a): a is Attempt => !!a);
  const qIds = [...new Set(officials.flatMap((a) => a.questionOrder))];
  const questions = new Map((await repo.listQuestions({ ids: qIds })).map((q) => [q.id, q] as [string, Question]));
  const perLesson = new Map<string, { answered: number; correct: number }>();
  for (const a of officials) {
    for (const qid of a.questionOrder) {
      const q = questions.get(qid);
      if (!q) continue;
      const m = perLesson.get(q.lessonId) ?? { answered: 0, correct: 0 };
      m.answered++;
      if (a.answers[qid] === q.correctIndex) m.correct++;
      perLesson.set(q.lessonId, m);
    }
  }
  const mastery: LessonMastery[] = lessons
    .filter((l) => perLesson.has(l.id))
    .map((l) => {
      const m = perLesson.get(l.id)!;
      return { lesson: l, ...m, rate: m.correct / m.answered };
    })
    .sort((a, b) => a.rate - b.rate);

  const taken = history.filter((h) => h.official);
  const percents = taken.map((h) => h.percent!);
  const missed = history.filter((h) => !h.official && examPhase(h.exam) === "closed");
  const half = Math.floor(percents.length / 2);
  const trend =
    percents.length >= 2 ? round1((avg(percents.slice(half)) ?? 0) - (avg(percents.slice(0, half)) ?? 0)) : null;

  return {
    student,
    history,
    mastery,
    summary: {
      examsTaken: taken.length,
      examsMissed: missed.length,
      average: avg(percents),
      best: percents.length ? Math.max(...percents) : null,
      worst: percents.length ? Math.min(...percents) : null,
      last: percents.length ? percents[percents.length - 1] : null,
      trend,
      averageRank: avg(taken.map((h) => h.rank!).filter(Boolean)),
    },
  };
}

/** ملخص كل الطلاب: المعدل وعدد الاختبارات (لصفحة الطلاب والترتيب العام) */
export async function studentsOverview() {
  const [settings, students, exams, attempts] = await Promise.all([
    repo.getSettings(),
    repo.listStudents(),
    repo.listExams(),
    repo.listAttempts(),
  ]);
  const closedOrOpen = exams.filter((e) => e.published && examPhase(e) !== "upcoming");
  const closedCount = exams.filter((e) => e.published && examPhase(e) === "closed").length;
  const rows = students.map((s) => {
    const mine = attempts.filter((a) => a.studentId === s.id);
    const officials = closedOrOpen
      .map((e) => officialAttempt(mine.filter((a) => a.examId === e.id), settings.retakePolicy))
      .filter((a): a is Attempt => !!a);
    return {
      student: s,
      examsTaken: officials.length,
      average: avg(officials.map(percent)),
      lastActivity: mine.length ? mine[mine.length - 1].startedAt : null,
    };
  });
  const ranks = rankBy(rows, (r) => r.average);
  return {
    closedCount,
    rows: rows.map((r) => ({ ...r, overallRank: ranks.get(r) ?? null })),
  };
}

// ---------------- لوحة الشرف ----------------
export interface HonorEntry {
  studentId: string;
  name: string;
  gender: Gender;
  rank: number;
  /** نسبة مئوية */
  value: number;
  /** نص إضافي: "28 من 40" أو "3 اختبارات" */
  detail: string;
}
export interface HonorBoard {
  topAverage: HonorEntry[];
  lastExam: { id: string; title: string; top: HonorEntry[] } | null;
  /** ترتيب طالب معين (لصفحة الطالب) */
  me?: { averageRank: number | null; lastExamRank: number | null; of: number; lastOf: number };
}

/**
 * أعلى المعدلات العامة، وأعلى العلامات بآخر اختبار سكّر.
 * gender: يحصر الترتيب بطلاب جنس واحد (الطالب بيشوف ترتيب صفه بس).
 */
export async function honorBoard(opts: { gender?: Gender; limit?: number; meId?: string } = {}): Promise<HonorBoard> {
  const limit = opts.limit ?? 3;
  const inScope = (s: Student) => s.active && (!opts.gender || s.gender === opts.gender);
  const examsWord = (n: number) => (n === 1 ? "اختبار واحد" : n === 2 ? "اختبارين" : n <= 10 ? `${n} اختبارات` : `${n} اختبار`);

  const [overview, exams] = await Promise.all([studentsOverview(), repo.listExams()]);
  const avgRows = overview.rows.filter((r) => inScope(r.student) && r.average !== null);
  const avgRanks = rankBy(avgRows, (r) => r.average);
  const topAverage = [...avgRows]
    .sort((a, b) => avgRanks.get(a)! - avgRanks.get(b)!)
    .slice(0, limit)
    .map((r) => ({
      studentId: r.student.id,
      name: r.student.fullName,
      gender: r.student.gender,
      rank: avgRanks.get(r)!,
      value: r.average!,
      detail: examsWord(r.examsTaken),
    }));

  const last = exams
    .filter((e) => e.published && examPhase(e) === "closed")
    .sort((a, b) => b.endsAt.localeCompare(a.endsAt))[0];
  let lastExam: HonorBoard["lastExam"] = null;
  let lastRanks = new Map<ExamResultRow, number>();
  let lastRows: ExamResultRow[] = [];
  if (last) {
    const res = await examResults(last.id);
    lastRows = (res?.rows ?? []).filter((r) => inScope(r.student) && r.percent !== null);
    lastRanks = rankBy(lastRows, (r) => r.percent);
    lastExam = {
      id: last.id,
      title: last.title,
      top: [...lastRows]
        .sort((a, b) => lastRanks.get(a)! - lastRanks.get(b)!)
        .slice(0, limit)
        .map((r) => ({
          studentId: r.student.id,
          name: r.student.fullName,
          gender: r.student.gender,
          rank: lastRanks.get(r)!,
          value: r.percent!,
          detail: `${r.score} من ${r.total}`,
        })),
    };
  }

  const board: HonorBoard = { topAverage, lastExam };
  if (opts.meId) {
    const mine = avgRows.find((r) => r.student.id === opts.meId);
    const mineLast = lastRows.find((r) => r.student.id === opts.meId);
    board.me = {
      averageRank: mine ? avgRanks.get(mine)! : null,
      lastExamRank: mineLast ? lastRanks.get(mineLast)! : null,
      of: avgRows.length,
      lastOf: lastRows.length,
    };
  }
  return board;
}
