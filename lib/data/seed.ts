// بيانات تجريبية للتطوير.
// بيانات الدخول التجريبية:
//   كل الطلاب: كلمة السر 1234
//   المعلم:    TEACHER_INITIAL_PASSWORD من .env.local (الافتراضي teacher123)

import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { addDays, localToIso, todayLocal } from "../time";
import type { MockDb } from "./mock-repo";
import { newLinkCode } from "./link-code";
import { DEFAULT_TEACHER_EMAIL } from "./teacher-email";
import { loadBank } from "./bank";
import type { Attempt, Exam, Gender, Lesson, Question, Student } from "./types";

export const SEED_STUDENT_PASSWORD = "1234";


export const SEED_STUDENTS: { fullName: string; gender: Gender; skill: number }[] = [
  { fullName: "أحمد خالد العمري", gender: "male", skill: 0.9 },
  { fullName: "محمد سامي الزعبي", gender: "male", skill: 0.75 },
  { fullName: "عمر يوسف الخطيب", gender: "male", skill: 0.6 },
  { fullName: "يزن محمود الحسن", gender: "male", skill: 0.82 },
  { fullName: "عبد الله ماهر النجار", gender: "male", skill: 0.5 },
  { fullName: "ليث فراس العبادي", gender: "male", skill: 0.68 },
  { fullName: "سارة أحمد المومني", gender: "female", skill: 0.93 },
  { fullName: "رهف علي الشريف", gender: "female", skill: 0.78 },
  { fullName: "لين محمد العتوم", gender: "female", skill: 0.64 },
  { fullName: "جنى خالد الرواشدة", gender: "female", skill: 0.87 },
  { fullName: "مريم عمر القضاة", gender: "female", skill: 0.55 },
  { fullName: "تالا سامر الحياري", gender: "female", skill: 0.71 },
];

// مولّد أرقام عشوائية ثابت حتى تطلع البيانات نفسها كل مرة
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildSeed(): MockDb {
  const rand = rng(42);
  const created = new Date(Date.now() - 30 * 86400000).toISOString();
  const teacherPassword = process.env.TEACHER_INITIAL_PASSWORD || "teacher123";
  const studentHash = bcrypt.hashSync(SEED_STUDENT_PASSWORD, 10);

  const lessons: Lesson[] = [];
  const questions: Question[] = [];
  loadBank().forEach((l, li) => {
    const lesson: Lesson = { id: randomUUID(), title: l.title, unit: l.unit, sortOrder: li + 1, createdAt: created };
    lessons.push(lesson);
    l.questions.forEach(({ text, options, correctIndex, explanation }, qi) => {
      const ts = new Date(Date.parse(created) + li * 1000 + qi).toISOString();
      questions.push({
        id: randomUUID(),
        lessonId: lesson.id,
        text,
        options,
        correctIndex,
        explanation,
        createdAt: ts,
        updatedAt: ts,
      });
    });
  });

  const students: Student[] = SEED_STUDENTS.map((s) => ({
    id: randomUUID(),
    fullName: s.fullName,
    gender: s.gender,
    passwordHash: studentHash,
    active: true,
    notes: null,
    createdAt: created,
  }));

  const today = todayLocal();
  const qIdsFor = (lessonIdx: number[]) =>
    questions.filter((q) => lessonIdx.some((i) => lessons[i].id === q.lessonId)).map((q) => q.id);

  const mkExam = (title: string, day: string, from: string, to: string, lessonIdx: number[]): Exam => ({
    id: randomUUID(),
    title,
    startsAt: localToIso(day, from),
    endsAt: localToIso(day, to),
    durationMinutes: 40,
    lessonIds: lessonIdx.map((i) => lessons[i].id),
    questionIds: qIdsFor(lessonIdx),
    shuffleOptions: true,
    showReview: true,
    published: true,
    createdAt: created,
  });

  const exams: Exam[] = [
    mkExam("اختبار 1", addDays(today, -3), "18:00", "21:00", [0, 1]),
    mkExam("اختبار 2", addDays(today, -2), "18:00", "21:00", [2, 3]),
    mkExam("اختبار 3", addDays(today, -1), "18:00", "21:00", [4, 5]),
    mkExam("اختبار 4", today, "00:00", "23:59", [6, 7]),
    mkExam("اختبار 5", addDays(today, 1), "19:00", "21:00", [8, 9]),
  ];

  // محاولات تجريبية للاختبارات السابقة + بعض طلاب اليوم
  const attempts: Attempt[] = [];
  const byId = new Map(questions.map((q) => [q.id, q]));
  exams.slice(0, 4).forEach((exam, ei) => {
    SEED_STUDENTS.forEach((s, si) => {
      const isToday = ei === 3;
      if (isToday && si % 3 !== 0) return; // اليوم: بس جزء من الطلاب قدموا
      if (!isToday && rand() < 0.12) return; // غياب عشوائي
      const order = shuffle(exam.questionIds, rand);
      const answers: Record<string, number> = {};
      let score = 0;
      // تحسّن تدريجي + نقطة ضعف بدرس السيرة لبعض الطلاب
      const improve = ei * 0.03;
      for (const qid of order) {
        const q = byId.get(qid)!;
        const weak = q.lessonId === lessons[1].id && si % 2 === 0 ? 0.25 : 0;
        const correct = rand() < Math.min(0.98, s.skill + improve - weak);
        const pick = correct ? q.correctIndex : (q.correctIndex + 1 + Math.floor(rand() * 3)) % 4;
        answers[qid] = pick;
        if (pick === q.correctIndex) score++;
      }
      const started = new Date(Date.parse(exam.startsAt) + (10 + si * 4) * 60000);
      const took = (12 + Math.floor(rand() * 25)) * 60000;
      attempts.push({
        id: randomUUID(),
        examId: exam.id,
        studentId: students[si].id,
        attemptNo: 1,
        status: "submitted",
        startedAt: started.toISOString(),
        deadlineAt: new Date(started.getTime() + exam.durationMinutes * 60000).toISOString(),
        submittedAt: new Date(started.getTime() + took).toISOString(),
        questionOrder: order,
        optionOrders: Object.fromEntries(order.map((id) => [id, shuffle([0, 1, 2, 3], rand)])),
        answers,
        answersSeq: order.length,
        score,
        total: order.length,
      });
    });
  });

  return {
    settings: {
      platformName: "رُسوخ الإسلامية",
      teacherEmail: DEFAULT_TEACHER_EMAIL,
      showLeaderboard: true,
      teacherPasswordHash: bcrypt.hashSync(teacherPassword, 10),
      defaultDurationMinutes: 40,
      defaultQuestionsPerLesson: 20,
      retakePolicy: "latest",
      maleLinkCode: newLinkCode(),
      femaleLinkCode: newLinkCode(),
    },
    students,
    lessons,
    questions,
    exams,
    attempts,
    retakes: [],
  };
}
