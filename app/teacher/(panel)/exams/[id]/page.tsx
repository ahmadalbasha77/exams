import Link from "next/link";
import { ArrowNextIcon } from "@/components/icons";
import { notFound } from "next/navigation";
import { repo } from "@/lib/data";
import { examResults } from "@/lib/services/stats";
import { formatDate, formatDuration, formatTime } from "@/lib/time";
import { deleteExamAction, grantRetakeAction, quickTimeAction, togglePublishAction } from "@/app/actions/teacher";
import { ConfirmButton, SubmitButton } from "@/components/forms";
import { Badge, ButtonLink, PageHeader, Panel, Pct, cx } from "@/components/ui";
import { PhaseBadge } from "../phase-badge";

const LETTERS = ["أ", "ب", "ج", "د"];

export default async function ExamDetailPage({ params, searchParams }: PageProps<"/teacher/exams/[id]">) {
  const { id } = await params;
  const { g } = await searchParams;
  const [data, lessons] = await Promise.all([examResults(id), repo.listLessons()]);
  if (!data) notFound();
  const { exam, phase, rows, summary, questionStats } = data;
  const filter = g === "male" || g === "female" ? g : "all";
  const shown = rows.filter((r) => filter === "all" || r.student.gender === filter);
  const lessonName = new Map(lessons.map((l) => [l.id, l.title]));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={exam.title}
        sub={
          <span className="flex flex-wrap items-center gap-2">
            <PhaseBadge phase={phase} />
            {formatDate(exam.startsAt)}، من <span className="tabular">{formatTime(exam.startsAt)}</span> إلى{" "}
            <span className="tabular">{formatTime(exam.endsAt)}</span>، المدة {exam.durationMinutes} دقيقة،{" "}
            {exam.questionIds.length} سؤال
          </span>
        }
        actions={
          <>
            <ButtonLink href={`/teacher/exams/${exam.id}/export`} variant="secondary" download>
              تصدير Excel
            </ButtonLink>
            <ButtonLink href={`/teacher/exams/${exam.id}/edit`} variant="secondary">
              تعديل
            </ButtonLink>
          </>
        }
      />

      <div className="space-y-6">
        {/* تحكم سريع بالوقت */}
        <div className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-sm">
          <span className="text-muted">تحكم سريع:</span>
          {phase !== "closed" && (
            <form action={quickTimeAction} className="flex items-center gap-1">
              <input type="hidden" name="id" value={exam.id} />
              <input type="hidden" name="kind" value="extend" />
              <select name="minutes" className="h-8 rounded-md border border-line bg-white px-2 text-sm" defaultValue="15">
                <option value="5">5 دقائق</option>
                <option value="15">15 دقيقة</option>
                <option value="30">30 دقيقة</option>
                <option value="60">ساعة</option>
              </select>
              <SubmitButton variant="secondary" size="sm" pendingText="...">
                تمديد الإغلاق
              </SubmitButton>
            </form>
          )}
          {(phase === "upcoming" || phase === "draft") && (
            <form action={quickTimeAction}>
              <input type="hidden" name="id" value={exam.id} />
              <input type="hidden" name="kind" value="openNow" />
              <SubmitButton size="sm" pendingText="...">افتح الآن</SubmitButton>
            </form>
          )}
          {phase === "open" && (
            <form action={quickTimeAction}>
              <input type="hidden" name="id" value={exam.id} />
              <input type="hidden" name="kind" value="closeNow" />
              <ConfirmButton variant="danger" size="sm" message="إغلاق الاختبار الآن؟ لن يتمكن الطلاب الذين لم يبدؤوا من الدخول.">
                أغلق الآن
              </ConfirmButton>
            </form>
          )}
          <form action={togglePublishAction}>
            <input type="hidden" name="id" value={exam.id} />
            <SubmitButton variant="ghost" size="sm" pendingText="...">
              {exam.published ? "إخفاء عن الطلاب" : "نشر للطلاب"}
            </SubmitButton>
          </form>
        </div>

        {/* الملخص */}
        <dl className="grid grid-cols-3 overflow-hidden rounded-xl border border-line bg-white lg:grid-cols-6 [&>div]:border-line [&>div:nth-child(-n+3)]:border-b lg:[&>div:nth-child(-n+3)]:border-b-0 [&>div:not(:nth-child(3n))]:border-e lg:[&>div:not(:nth-child(6))]:border-e">
          <Stat label="سلّموا" value={`${summary.submitted}/${summary.total}`} />
          <Stat label="يقدّمون الآن" value={summary.inProgress} />
          <Stat label="لم يدخلوا" value={summary.absent} tone={summary.absent ? "wrong" : undefined} />
          <Stat label="المتوسط" value={summary.average === null ? "—" : `${summary.average}%`} />
          <Stat label="أعلى علامة" value={summary.highest === null ? "—" : `${summary.highest}%`} />
          <Stat label="أدنى علامة" value={summary.lowest === null ? "—" : `${summary.lowest}%`} />
        </dl>

        {/* النتائج */}
        <Panel
          title="ترتيب الطلاب"
          action={
            <div className="flex gap-1 text-sm">
              {(
                [
                  ["all", "الكل"],
                  ["male", "طلاب"],
                  ["female", "طالبات"],
                ] as const
              ).map(([k, label]) => (
                <Link
                  key={k}
                  href={k === "all" ? `/teacher/exams/${exam.id}` : `/teacher/exams/${exam.id}?g=${k}`}
                  className={cx("rounded-md px-3 py-1", filter === k ? "bg-ink text-white" : "text-muted hover:bg-paper")}
                >
                  {label}
                </Link>
              ))}
            </div>
          }
        >
          <ul className="-mx-4 -my-4 divide-y divide-line sm:-mx-5 sm:-my-5">
            {shown.map((r) => (
              <li key={r.student.id} className={cx("flex items-center gap-3 px-4 py-3 sm:px-5", r.status === "absent" && "bg-wrong-50/40")}>
                <span className="tabular w-6 shrink-0 text-center text-sm font-semibold text-muted">{r.rank ?? "—"}</span>
                <div className="min-w-0 flex-1">
                  <Link href={`/teacher/students/${r.student.id}`} className="block truncate font-medium hover:text-ink hover:underline">
                    {r.student.fullName}
                  </Link>
                  <div className="mt-0.5 text-xs text-muted">
                    {r.student.gender === "male" ? "طالب" : "طالبة"}
                    {r.durationMs ? (
                      <>
                        ، خلال <span className="tabular">{formatDuration(r.durationMs)}</span>
                      </>
                    ) : null}
                    {r.allowedAttempts > 1 && (
                      <>
                        ، <span className="whitespace-nowrap">محاولات <span className="tabular">{r.attempts.length}/{r.allowedAttempts}</span></span>
                      </>
                    )}
                  </div>
                  {r.attempts.length >= r.allowedAttempts && r.status !== "in_progress" && (
                    <form action={grantRetakeAction} className="no-print">
                      <input type="hidden" name="examId" value={exam.id} />
                      <input type="hidden" name="studentId" value={r.student.id} />
                      <ConfirmButton
                        variant="ghost"
                        size="sm"
                        className="-ms-1 h-7! px-1! text-xs! font-normal text-gilt! hover:bg-transparent! hover:underline"
                        message={`السماح لـ ${r.student.fullName} بمحاولة جديدة؟`}
                      >
                        السماح بإعادة الاختبار
                      </ConfirmButton>
                    </form>
                  )}
                </div>
                {r.status === "absent" ? (
                  <Badge tone="wrong">لم يدخل</Badge>
                ) : (
                  <Link
                    href={`/teacher/attempts/${(r.official ?? r.attempts.find((x) => x.status === "in_progress") ?? r.attempts[0]).id}`}
                    className="flex shrink-0 items-center gap-2.5 rounded-md px-1.5 py-1 hover:bg-ink-50"
                    title="عرض إجاباته"
                  >
                    {r.status === "submitted" ? (
                      <>
                        <span className="tabular text-sm text-muted">
                          {r.score}/{r.total}
                        </span>
                        <Pct value={r.percent} />
                      </>
                    ) : (
                      <Badge tone="gilt">يقدّم الآن</Badge>
                    )}
                    <ArrowNextIcon size={16} className="text-muted/60" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Panel>

        {/* تحليل الأسئلة */}
        <Panel title="تحليل الأسئلة (الأصعب أولاً)">
          {summary.submitted === 0 ? (
            <p className="text-sm text-muted">يظهر التحليل بعد أن يسلّم أول طالب.</p>
          ) : (
            <ol className="space-y-3">
              {questionStats.map((s) => (
                <li key={s.question.id}>
                  <details className="group rounded-lg border border-line">
                    <summary className="flex cursor-pointer list-none items-center gap-4 px-4 py-3">
                      <div className="w-14 shrink-0">
                        <Pct value={s.rate === null ? null : Math.round(s.rate * 100)} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-naskh">{s.question.text}</p>
                        <p className="text-xs text-muted">{lessonName.get(s.question.lessonId)}</p>
                      </div>
                      <span className="tabular shrink-0 text-xs text-muted">
                        {s.correct}/{s.answered} صحيحة
                      </span>
                    </summary>
                    <ul className="space-y-1 border-t border-line px-4 py-3 text-sm">
                      {s.question.options.map((o, oi) => (
                        <li key={oi} className={cx(oi === s.question.correctIndex && "font-semibold text-good")}>
                          {LETTERS[oi]}) {o}
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <div className="no-print flex justify-end">
          <form action={deleteExamAction}>
            <input type="hidden" name="id" value={exam.id} />
            <ConfirmButton
              variant="danger"
              message="حذف الاختبار مع كل نتائجه؟ هذا الإجراء لا يمكن التراجع عنه."
            >
              حذف الاختبار
            </ConfirmButton>
          </form>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "wrong" }) {
  return (
    <div className="px-3 py-3 sm:px-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cx("tabular mt-1 text-lg font-semibold sm:text-xl", tone === "wrong" && "text-wrong")}>{value}</dd>
    </div>
  );
}
