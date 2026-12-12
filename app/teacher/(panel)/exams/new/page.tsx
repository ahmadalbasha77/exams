import { repo } from "@/lib/data";
import { todayLocal } from "@/lib/time";
import { PageHeader } from "@/components/ui";
import { ExamForm } from "../exam-form";
import { lessonsWithCounts, nextLessons } from "../lessons-with-counts";

export default async function NewExamPage() {
  const [settings, lessons, exams] = await Promise.all([repo.getSettings(), lessonsWithCounts(), repo.listExams()]);
  // الاختبار الجديد يبدأ بالدرسين الجايين بالترتيب (أول درسين ما انختبروا)
  const next = nextLessons(lessons);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="اختبار جديد"
        sub={
          next.length
            ? `اختير الدرسان التاليان بالترتيب: ${next.map((l) => `${l.no}. ${l.title}`).join("، ")}. يمكنك تغييرهما.`
            : undefined
        }
      />
      <ExamForm
        lessons={lessons}
        locked={false}
        values={{
          // رقم الاختبار وأسماء دروسه: "11. درس، درس" (بيقدر المعلم يغيّره)
          title: `${exams.length + 1}. ${next.map((l) => l.title.trim()).join("، ") || "اختبار جديد"}`,
          date: todayLocal(),
          from: "18:00",
          to: "21:00",
          duration: settings.defaultDurationMinutes,
          lessonIds: next.map((l) => l.id),
          perLesson: settings.defaultQuestionsPerLesson,
          shuffleOptions: true,
          showReview: true,
          published: true,
        }}
      />
    </div>
  );
}
