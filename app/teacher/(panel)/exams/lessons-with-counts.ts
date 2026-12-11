import "server-only";
import { repo } from "@/lib/data";

export type LessonOption = {
  id: string;
  /** رقم الدرس بالترتيب العام (1، 2، 3...) */
  no: number;
  title: string;
  unit: string | null;
  count: number;
  /** عدد الاختبارات اللي شملت هذا الدرس */
  examCount: number;
};

export async function lessonsWithCounts(): Promise<LessonOption[]> {
  const [lessons, questions, exams] = await Promise.all([repo.listLessons(), repo.listQuestions(), repo.listExams()]);
  return lessons.map((l, i) => ({
    id: l.id,
    no: i + 1,
    title: l.title,
    unit: l.unit,
    count: questions.filter((q) => q.lessonId === l.id).length,
    examCount: exams.filter((e) => e.lessonIds.includes(l.id)).length,
  }));
}

/** الدرسين الجايين بالترتيب: أول درسين ما دخلوا بأي اختبار ولهم أسئلة */
export function nextLessons(lessons: LessonOption[], n = 2): LessonOption[] {
  return lessons.filter((l) => l.examCount === 0 && l.count > 0).slice(0, n);
}
