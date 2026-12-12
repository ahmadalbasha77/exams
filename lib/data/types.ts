// أنواع البيانات الأساسية للمنصة – نفس أعمدة جداول Supabase لكن بصيغة camelCase

export type Gender = "male" | "female";
export type RetakePolicy = "first" | "highest" | "latest";

export interface Settings {
  platformName: string;
  /** إيميل دخول المعلم (حروف صغيرة) */
  teacherEmail: string;
  teacherPasswordHash: string;
  defaultDurationMinutes: number;
  defaultQuestionsPerLesson: number;
  retakePolicy: RetakePolicy;
  /** رمز رابط دخول الطلاب: /s/<code> */
  maleLinkCode: string;
  /** رمز رابط دخول الطالبات */
  femaleLinkCode: string;
  /** الطلاب بيشوفوا لوحة الشرف (أعلى معدل وأعلى علامة) بصفحتهم */
  showLeaderboard: boolean;
}

export interface Student {
  id: string;
  fullName: string;
  gender: Gender;
  passwordHash: string;
  /** نسخة مشفّرة من كلمة السر ليعرضها المعلم (lib/secret-box.ts) */
  passwordEnc?: string | null;
  active: boolean;
  notes: string | null;
  createdAt: string;
}

export interface Lesson {
  id: string;
  title: string;
  unit: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface Question {
  id: string;
  lessonId: string;
  text: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Exam {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  lessonIds: string[];
  questionIds: string[];
  shuffleOptions: boolean;
  showReview: boolean;
  published: boolean;
  createdAt: string;
}

export interface Attempt {
  id: string;
  examId: string;
  studentId: string;
  attemptNo: number;
  status: "in_progress" | "submitted";
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
  questionOrder: string[];
  /** ترتيب الخيارات المعروض لكل سؤال: [2,0,3,1] يعني أول خيار معروض هو الخيار الأصلي رقم 2 */
  optionOrders: Record<string, number[]>;
  /** الإجابات: رقم الخيار الأصلي (0..3) لكل سؤال */
  answers: Record<string, number>;
  answersSeq: number;
  score: number | null;
  total: number;
}

export interface Retake {
  id: string;
  examId: string;
  studentId: string;
  createdAt: string;
}

// ---- مدخلات الإنشاء ----
export type NewStudent = Pick<Student, "fullName" | "gender" | "passwordHash"> &
  Partial<Pick<Student, "active" | "notes" | "passwordEnc">>;
export type NewLesson = Pick<Lesson, "title"> & Partial<Pick<Lesson, "unit" | "sortOrder">>;
export type NewQuestion = Pick<Question, "lessonId" | "text" | "options" | "correctIndex"> &
  Partial<Pick<Question, "explanation">>;
export type NewExam = Omit<Exam, "id" | "createdAt">;
export type NewAttempt = Omit<Attempt, "id">;
