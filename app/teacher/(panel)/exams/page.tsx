import Link from "next/link";
import { repo } from "@/lib/data";
import { examPhase } from "@/lib/services/exams";
import { formatDate, formatTime } from "@/lib/time";
import { ArrowNextIcon } from "@/components/icons";
import { ButtonLink, Empty, PageHeader } from "@/components/ui";
import { PhaseBadge } from "./phase-badge";

export default async function ExamsPage() {
  const [exams, lessons, attempts, students] = await Promise.all([
    repo.listExams(),
    repo.listLessons(),
    repo.listAttempts(),
    repo.listStudents({ activeOnly: true }),
  ]);
  const lessonMap = new Map(lessons.map((l, i) => [l.id, `${i + 1}. ${l.title}`]));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="الاختبارات"
        sub={`${exams.length} اختبار`}
        actions={
          <>
            <ButtonLink href="/teacher/exams/new" className="flex-1 sm:flex-none">
              اختبار جديد
            </ButtonLink>
            <ButtonLink href="/teacher/export" variant="secondary" download className="flex-1 sm:flex-none">
              كشف العلامات (Excel)
            </ButtonLink>
          </>
        }
      />
      {exams.length === 0 ? (
        <Empty>لا توجد اختبارات بعد. ابدأ بإضافة الدروس والأسئلة، ثم أنشئ أول اختبار.</Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {/* بالترتيب: الأقدم أولاً، حتى يمشي مع ترقيم الاختبارات */}
          {[...exams].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map((e) => {
            const done = new Set(attempts.filter((a) => a.examId === e.id && a.status === "submitted").map((a) => a.studentId)).size;
            const pct = students.length ? (done / students.length) * 100 : 0;
            return (
              <li key={e.id}>
                <Link href={`/teacher/exams/${e.id}`} className="flex items-center gap-4 px-4 py-4 hover:bg-ink-50/40 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{e.title}</span>
                      <PhaseBadge phase={examPhase(e)} />
                    </div>
                    <div className="mt-1 text-sm text-muted">
                      {formatDate(e.startsAt)}،{" "}
                      <span className="tabular whitespace-nowrap">
                        {formatTime(e.startsAt)} – {formatTime(e.endsAt)}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs text-muted/90">
                      {e.lessonIds.map((id) => lessonMap.get(id)).join("، ")}
                    </div>
                  </div>
                  <div className="w-16 shrink-0 text-left">
                    <div className="tabular text-sm font-semibold">
                      {done}
                      <span className="font-normal text-muted">/{students.length}</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-paper">
                      <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1 text-[0.65rem] text-muted">سلّموا</div>
                  </div>
                  <ArrowNextIcon size={18} className="hidden shrink-0 text-muted/60 sm:block" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
