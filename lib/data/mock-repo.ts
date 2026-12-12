// مصدر بيانات تجريبي: يحفظ كل شي بملف JSON داخل مجلد .data
// مخصص للتطوير والتجربة فقط. للإنتاج استخدم Supabase (DATA_SOURCE=supabase).

import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DataError } from "./errors";
import type { Repo } from "./repo";
import type { Attempt, Exam, Lesson, Question, Retake, Settings, Student } from "./types";
import { buildSeed } from "./seed";
import { newLinkCode } from "./link-code";
import { DEFAULT_TEACHER_EMAIL } from "./teacher-email";

export interface MockDb {
  settings: Settings;
  students: Student[];
  lessons: Lesson[];
  questions: Question[];
  exams: Exam[];
  attempts: Attempt[];
  retakes: Retake[];
}

const DATA_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");

// نحتفظ بنسخة بالذاكرة على مستوى العملية
const g = globalThis as unknown as { __mockDb?: MockDb };

function load(): MockDb {
  if (g.__mockDb) return g.__mockDb;
  if (fs.existsSync(DATA_FILE)) {
    g.__mockDb = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) as MockDb;
  } else {
    g.__mockDb = buildSeed();
    persist();
  }
  return g.__mockDb;
}

function persist() {
  if (!g.__mockDb) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(g.__mockDb, null, 2), "utf8");
  fs.renameSync(tmp, DATA_FILE);
}

const now = () => new Date().toISOString();
const clone = <T>(v: T): T => structuredClone(v);

function mustFind<T extends { id: string }>(list: T[], id: string, what: string): T {
  const item = list.find((x) => x.id === id);
  if (!item) throw new DataError("not_found", `${what} غير موجود`);
  return item;
}

function assertUniqueStudent(db: MockDb, s: Pick<Student, "fullName" | "gender">, exceptId?: string) {
  const dup = db.students.find(
    (x) => x.id !== exceptId && x.gender === s.gender && x.fullName.trim() === s.fullName.trim(),
  );
  if (dup) throw new DataError("duplicate", `الاسم "${s.fullName}" موجود مسبقاً`);
}

// الوضع التجريبي: عدّاد محاولات الدخول بالذاكرة
const throttle = new Map<string, { attempts: number; windowStart: number; lockedUntil: number }>();

export const mockRepo: Repo = {
  // ---------- الإعدادات ----------
  async getSettings() {
    const db = load();
    // ملفات تجريبية قديمة بدون رموز الروابط
    db.settings.teacherEmail ||= DEFAULT_TEACHER_EMAIL;
    db.settings.showLeaderboard ??= true;
    if (!db.settings.maleLinkCode || !db.settings.femaleLinkCode) {
      db.settings.maleLinkCode ||= newLinkCode();
      db.settings.femaleLinkCode ||= newLinkCode();
      persist();
    }
    return clone(db.settings);
  },
  async updateSettings(patch) {
    const db = load();
    db.settings = { ...db.settings, ...patch };
    persist();
    return clone(db.settings);
  },

  // ---------- الطلاب ----------
  async listStudents(filter) {
    return clone(
      load()
        .students.filter((s) => (filter?.gender ? s.gender === filter.gender : true))
        .filter((s) => (filter?.activeOnly ? s.active : true))
        .sort((a, b) => a.fullName.localeCompare(b.fullName, "ar")),
    );
  },
  async getStudent(id) {
    return clone(load().students.find((s) => s.id === id) ?? null);
  },
  async createStudents(input) {
    const db = load();
    const created: Student[] = [];
    for (const s of input) {
      assertUniqueStudent(db, s);
      const student: Student = {
        id: randomUUID(),
        fullName: s.fullName.trim(),
        gender: s.gender,
        passwordHash: s.passwordHash,
        passwordEnc: s.passwordEnc ?? null,
        active: s.active ?? true,
        notes: s.notes ?? null,
        createdAt: now(),
      };
      db.students.push(student);
      created.push(student);
    }
    persist();
    return clone(created);
  },
  async updateStudent(id, patch) {
    const db = load();
    const s = mustFind(db.students, id, "الطالب");
    const next = { ...s, ...patch };
    assertUniqueStudent(db, next, id);
    Object.assign(s, patch);
    persist();
    return clone(s);
  },
  async deleteStudent(id) {
    const db = load();
    db.students = db.students.filter((s) => s.id !== id);
    db.attempts = db.attempts.filter((a) => a.studentId !== id);
    db.retakes = db.retakes.filter((r) => r.studentId !== id);
    persist();
  },

  // ---------- الدروس ----------
  async listLessons() {
    return clone(
      [...load().lessons].sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt)),
    );
  },
  async getLesson(id) {
    return clone(load().lessons.find((l) => l.id === id) ?? null);
  },
  async createLesson(input) {
    const db = load();
    const lesson: Lesson = {
      id: randomUUID(),
      title: input.title.trim(),
      unit: input.unit ?? null,
      sortOrder: input.sortOrder ?? db.lessons.length + 1,
      createdAt: now(),
    };
    db.lessons.push(lesson);
    persist();
    return clone(lesson);
  },
  async updateLesson(id, patch) {
    const db = load();
    const l = mustFind(db.lessons, id, "الدرس");
    Object.assign(l, patch);
    persist();
    return clone(l);
  },
  async deleteLesson(id) {
    const db = load();
    if (db.questions.some((q) => q.lessonId === id))
      throw new DataError("in_use", "لا يمكن حذف درس فيه أسئلة. احذف الأسئلة أولاً.");
    db.lessons = db.lessons.filter((l) => l.id !== id);
    persist();
  },

  // ---------- الأسئلة ----------
  async listQuestions(filter) {
    let list = load().questions;
    if (filter?.lessonId) list = list.filter((q) => q.lessonId === filter.lessonId);
    if (filter?.lessonIds) list = list.filter((q) => filter.lessonIds!.includes(q.lessonId));
    if (filter?.ids) list = list.filter((q) => filter.ids!.includes(q.id));
    return clone([...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
  },
  async getQuestion(id) {
    return clone(load().questions.find((q) => q.id === id) ?? null);
  },
  async createQuestions(input) {
    const db = load();
    const base = Date.now();
    const created = input.map<Question>((q, i) => ({
      id: randomUUID(),
      lessonId: q.lessonId,
      text: q.text.trim(),
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation ?? null,
      // فرق ملي ثانية للحفاظ على الترتيب
      createdAt: new Date(base + i).toISOString(),
      updatedAt: new Date(base + i).toISOString(),
    }));
    db.questions.push(...created);
    persist();
    return clone(created);
  },
  async updateQuestion(id, patch) {
    const db = load();
    const q = mustFind(db.questions, id, "السؤال");
    Object.assign(q, patch, { updatedAt: now() });
    persist();
    return clone(q);
  },
  async deleteQuestion(id) {
    const db = load();
    db.questions = db.questions.filter((q) => q.id !== id);
    persist();
  },
  async listExamsUsingQuestion(questionId) {
    return clone(load().exams.filter((e) => e.questionIds.includes(questionId)));
  },

  // ---------- الاختبارات ----------
  async listExams() {
    return clone([...load().exams].sort((a, b) => b.startsAt.localeCompare(a.startsAt)));
  },
  async getExam(id) {
    return clone(load().exams.find((e) => e.id === id) ?? null);
  },
  async createExam(input) {
    const db = load();
    const exam: Exam = { ...input, id: randomUUID(), createdAt: now() };
    db.exams.push(exam);
    persist();
    return clone(exam);
  },
  async updateExam(id, patch) {
    const db = load();
    const e = mustFind(db.exams, id, "الاختبار");
    Object.assign(e, patch);
    persist();
    return clone(e);
  },
  async deleteExam(id) {
    const db = load();
    db.exams = db.exams.filter((e) => e.id !== id);
    db.attempts = db.attempts.filter((a) => a.examId !== id);
    db.retakes = db.retakes.filter((r) => r.examId !== id);
    persist();
  },

  // ---------- المحاولات ----------
  async listAttempts(filter) {
    return clone(
      load()
        .attempts.filter((a) => (filter?.examId ? a.examId === filter.examId : true))
        .filter((a) => (filter?.studentId ? a.studentId === filter.studentId : true))
        .sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
    );
  },
  async getAttempt(id) {
    return clone(load().attempts.find((a) => a.id === id) ?? null);
  },
  async createAttempt(input) {
    const db = load();
    const dup = db.attempts.find(
      (a) => a.examId === input.examId && a.studentId === input.studentId && a.attemptNo === input.attemptNo,
    );
    if (dup) throw new DataError("duplicate", "المحاولة موجودة مسبقاً");
    const attempt: Attempt = { ...input, id: randomUUID() };
    db.attempts.push(attempt);
    persist();
    return clone(attempt);
  },
  async updateAttempt(id, patch) {
    const db = load();
    const a = mustFind(db.attempts, id, "المحاولة");
    Object.assign(a, patch);
    persist();
    return clone(a);
  },
  async saveAnswers(id, answers, seq) {
    const db = load();
    const a = mustFind(db.attempts, id, "المحاولة");
    if (a.status !== "in_progress" || seq <= a.answersSeq) return false;
    a.answers = answers;
    a.answersSeq = seq;
    persist();
    return true;
  },

  // ---------- الإعادة ----------
  async listRetakes(filter) {
    return clone(
      load()
        .retakes.filter((r) => (filter?.examId ? r.examId === filter.examId : true))
        .filter((r) => (filter?.studentId ? r.studentId === filter.studentId : true)),
    );
  },
  async createRetake(examId, studentId) {
    const db = load();
    const r: Retake = { id: randomUUID(), examId, studentId, createdAt: now() };
    db.retakes.push(r);
    persist();
    return clone(r);
  },

  async loginAttempt(key, max, windowSeconds, lockSeconds) {
    const now = Date.now();
    const t = throttle.get(key) ?? { attempts: 0, windowStart: now, lockedUntil: 0 };
    if (t.lockedUntil > now) return Math.ceil((t.lockedUntil - now) / 1000);
    if (t.windowStart < now - windowSeconds * 1000) {
      t.attempts = 0;
      t.windowStart = now;
    }
    t.attempts++;
    if (t.attempts > max) {
      throttle.set(key, { attempts: 0, windowStart: now, lockedUntil: now + lockSeconds * 1000 });
      return lockSeconds;
    }
    throttle.set(key, { ...t, lockedUntil: 0 });
    return 0;
  },
  async loginReset(key) {
    throttle.delete(key);
  },
};
