import { notFound } from "next/navigation";
import { repo } from "@/lib/data";
import { isoToLocal } from "@/lib/time";
import { PageHeader } from "@/components/ui";
import { ExamForm } from "../../exam-form";
import { lessonsWithCounts } from "../../lessons-with-counts";

export default async function EditExamPage({ params }: PageProps<"/teacher/exams/[id]/edit">) {
  const { id } = await params;
  const [exam, lessons, attempts, settings] = await Promise.all([
    repo.getExam(id),
    lessonsWithCounts(),
    repo.listAttempts({ examId: id }),
    repo.getSettings(),
  ]);
  if (!exam) notFound();
  const start = isoToLocal(exam.startsAt);
  const end = isoToLocal(exam.endsAt);
  const perLesson = exam.questionIds.length / Math.max(1, exam.lessonIds.length);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="تعديل الاختبار" sub={exam.title} />
      <ExamForm
        lessons={lessons}
        locked={attempts.length > 0}
        values={{
          id: exam.id,
          title: exam.title,
          date: start.date,
          from: start.time,
          to: end.time,
          duration: exam.durationMinutes,
          lessonIds: exam.lessonIds,
          perLesson: Math.round(perLesson) || settings.defaultQuestionsPerLesson,
          shuffleOptions: exam.shuffleOptions,
          showReview: exam.showReview,
          published: exam.published,
        }}
      />
    </div>
  );
}
