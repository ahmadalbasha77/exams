// واجهة طبقة التخزين. أي مصدر بيانات (تجريبي أو Supabase) لازم يطبّقها.
// المنطق (التصحيح، الخلط، الإحصائيات) موجود في lib/services وما بيعتمد على نوع المصدر.

import type {
  Attempt,
  Exam,
  Gender,
  Lesson,
  NewAttempt,
  NewExam,
  NewLesson,
  NewQuestion,
  NewStudent,
  Question,
  Retake,
  Settings,
  Student,
} from "./types";

export interface Repo {
  // الإعدادات
  getSettings(): Promise<Settings>;
  updateSettings(patch: Partial<Settings>): Promise<Settings>;

  // الطلاب
  listStudents(filter?: { gender?: Gender; activeOnly?: boolean }): Promise<Student[]>;
  getStudent(id: string): Promise<Student | null>;
  createStudents(input: NewStudent[]): Promise<Student[]>;
  updateStudent(id: string, patch: Partial<Omit<Student, "id" | "createdAt">>): Promise<Student>;
  deleteStudent(id: string): Promise<void>;

  // الدروس
  listLessons(): Promise<Lesson[]>;
  getLesson(id: string): Promise<Lesson | null>;
  createLesson(input: NewLesson): Promise<Lesson>;
  updateLesson(id: string, patch: Partial<Omit<Lesson, "id" | "createdAt">>): Promise<Lesson>;
  deleteLesson(id: string): Promise<void>;

  // الأسئلة
  listQuestions(filter?: { lessonId?: string; lessonIds?: string[]; ids?: string[] }): Promise<Question[]>;
  getQuestion(id: string): Promise<Question | null>;
  createQuestions(input: NewQuestion[]): Promise<Question[]>;
  updateQuestion(id: string, patch: Partial<Omit<Question, "id" | "createdAt" | "updatedAt">>): Promise<Question>;
  deleteQuestion(id: string): Promise<void>;
  /** الاختبارات التي تحتوي هذا السؤال (لمنع حذف سؤال مستخدم) */
  listExamsUsingQuestion(questionId: string): Promise<Exam[]>;

  // الاختبارات
  listExams(): Promise<Exam[]>;
  getExam(id: string): Promise<Exam | null>;
  createExam(input: NewExam): Promise<Exam>;
  updateExam(id: string, patch: Partial<Omit<Exam, "id" | "createdAt">>): Promise<Exam>;
  deleteExam(id: string): Promise<void>;

  // المحاولات
  listAttempts(filter?: { examId?: string; studentId?: string }): Promise<Attempt[]>;
  getAttempt(id: string): Promise<Attempt | null>;
  createAttempt(input: NewAttempt): Promise<Attempt>;
  updateAttempt(id: string, patch: Partial<Omit<Attempt, "id">>): Promise<Attempt>;
  /** حفظ الإجابات فقط إذا كان الرقم التسلسلي أحدث من المحفوظ. يرجع false إذا تم تجاهله */
  saveAnswers(id: string, answers: Record<string, number>, seq: number): Promise<boolean>;

  // موافقات الإعادة
  listRetakes(filter?: { examId?: string; studentId?: string }): Promise<Retake[]>;
  createRetake(examId: string, studentId: string): Promise<Retake>;

  // الحماية من تخمين كلمات السر (عدّاد مشترك بين كل نسخ الخادم)
  /** يسجّل محاولة دخول للمفتاح. يرجع 0 إذا مسموح، أو عدد الثواني الباقية للقفل */
  loginAttempt(key: string, max: number, windowSeconds: number, lockSeconds: number): Promise<number>;
  /** يصفّر عدّاد المفتاح بعد دخول ناجح */
  loginReset(key: string): Promise<void>;
}
