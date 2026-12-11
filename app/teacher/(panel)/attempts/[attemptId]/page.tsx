import Link from "next/link";
import { notFound } from "next/navigation";
import { repo } from "@/lib/data";
import { ExamError, loadAttemptForTeacher, percent } from "@/lib/services/exams";
import { formatDate, formatDuration, formatTime } from "@/lib/time";
import { Badge, ButtonLink, Notice, Pct, cx } from "@/components/ui";
import { CheckIcon, XIcon } from "@/components/icons";

const LETTERS = ["أ", "ب", "ج", "د"];
const FILTERS = [
  ["all", "الكل"],
  ["right", "صحيحة"],
  ["wrong", "خاطئة"],
  ["blank", "لم يُجب"],
] as const;
type Filter = (typeof FILTERS)[number][0];

export default async function TeacherAttemptPage({ params, searchParams }: PageProps<"/teacher/attempts/[attemptId]">) {
  const { attemptId } = await params;
  const { show } = await searchParams;
  let data;
  try {
    data = await loadAttemptForTeacher(attemptId);
  } catch (e) {
    if (e instanceof ExamError) notFound();
    throw e;
  }
  const { attempt, exam, student, questions, siblings, officialId } = data;
  const lessons = await repo.listLessons();
  const lessonNo = new Map(lessons.map((l, i) => [l.id, i + 1]));

  const ordered = attempt.questionOrder.map((id) => questions.get(id)).filter((q) => !!q);
  const stateOf = (qid: string, correct: number): Exclude<Filter, "all"> =>
    attempt.answers[qid] === undefined ? "blank" : attempt.answers[qid] === correct ? "right" : "wrong";
  const numbered = ordered.map((q, i) => ({ q, n: i + 1, state: stateOf(q.id, q.correctIndex) }));
  const counts = {
    right: numbered.filter((x) => x.state === "right").length,
    wrong: numbered.filter((x) => x.state === "wrong").length,
    blank: numbered.filter((x) => x.state === "blank").length,
  };
  const filter: Filter = FILTERS.some(([k]) => k === show) ? (show as Filter) : "all";
  const visible = filter === "all" ? numbered : numbered.filter((x) => x.state === filter);

  // الإتقان حسب الدرس داخل هذه المحاولة
  const byLesson = [...new Set(ordered.map((q) => q.lessonId))].map((lid) => {
    const qs = numbered.filter((x) => x.q.lessonId === lid);
    return {
      id: lid,
      no: lessonNo.get(lid),
      title: lessons.find((l) => l.id === lid)?.title ?? "",
      right: qs.filter((x) => x.state === "right").length,
      total: qs.length,
    };
  }).sort((a, b) => (a.no ?? 0) - (b.no ?? 0));

  const done = attempt.status === "submitted";
  const took = attempt.submittedAt ? Date.parse(attempt.submittedAt) - Date.parse(attempt.startedAt) : null;
  const timedOut = !!attempt.submittedAt && Date.parse(attempt.submittedAt) >= Date.parse(attempt.deadlineAt) - 3000;
  const pct = done ? percent(attempt) : null;
  const base = `/teacher/attempts/${attempt.id}`;

  return (
    <div className="mx-auto max-w-4xl">
      {/* الرأس */}
      <div className="mb-6">
        <nav className="mb-2 flex flex-wrap items-center gap-x-2 text-sm text-muted">
          <Link href={`/teacher/students/${student.id}`} className="hover:text-ink hover:underline">
            {student.fullName}
          </Link>
          <span className="text-line">/</span>
          <Link href={`/teacher/exams/${exam.id}`} className="hover:text-ink hover:underline">
            {exam.title}
          </Link>
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-naskh text-[1.9rem] font-bold leading-[1.4] text-ink sm:text-[2.2rem]">
            اختبار {student.fullName}
          </h1>
          {siblings.length > 1 && (
            <div className="flex rounded-lg border border-line bg-white p-0.5 text-sm">
              {siblings.map((s) => (
                <Link
                  key={s.id}
                  href={`/teacher/attempts/${s.id}`}
                  className={cx(
                    "rounded-md px-3 py-1.5",
                    s.id === attempt.id ? "bg-ink text-white" : "text-muted hover:text-ink",
                  )}
                >
                  محاولة {s.attemptNo}
                  {s.id === officialId && <span className="ms-1 text-xs opacity-70">(المعتمدة)</span>}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {!done && (
        <div className="mb-5">
          <Notice tone="gilt">لا يزال الطالب يقدّم هذه المحاولة، والإجابات المعروضة هي ما حُفظ حتى الآن.</Notice>
        </div>
      )}

      {/* الملخص */}
      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="grid sm:grid-cols-[auto_1fr]">
          <div className="flex items-center gap-4 border-b border-line px-5 py-5 sm:border-b-0 sm:border-e sm:pe-8">
            <div>
              <div className="tabular text-4xl font-semibold leading-none text-ink">
                {done ? attempt.score : "—"}
                <span className="text-lg font-normal text-muted">/{attempt.total}</span>
              </div>
              <div className="mt-2">{pct !== null ? <Pct value={pct} /> : <Badge tone="gilt">يقدّم الآن</Badge>}</div>
            </div>
          </div>
          <dl className="grid grid-cols-3">
            <Count label="صحيحة" value={counts.right} tone="good" />
            <Count label="خاطئة" value={counts.wrong} tone="wrong" className="border-x border-line" />
            <Count label="لم يُجب" value={counts.blank} />
          </dl>
        </div>
        <dl className="grid grid-cols-2 gap-y-4 border-t border-line px-5 py-4 text-sm sm:grid-cols-4">
          <Info label="بدأ" value={<>{formatTime(attempt.startedAt)}<span className="block text-xs font-normal text-muted">{formatDate(attempt.startedAt)}</span></>} />
          <Info
            label="سلّم"
            value={
              attempt.submittedAt ? (
                <>
                  {formatTime(attempt.submittedAt)}
                  {timedOut && <span className="block text-xs font-normal text-gilt">تلقائياً، انتهى الوقت</span>}
                </>
              ) : (
                "لم يسلّم بعد"
              )
            }
          />
          <Info label="المدة المستغرقة" value={took !== null ? <span dir="ltr">{formatDuration(took)}</span> : "—"} />
          <Info label="الوقت المسموح" value={`${exam.durationMinutes} دقيقة`} />
        </dl>
      </section>

      {/* حسب الدرس */}
      {byLesson.length > 1 && (
        <section className="mt-5 grid gap-3 sm:grid-cols-2">
          {byLesson.map((l) => {
            const p = l.total ? Math.round((l.right / l.total) * 100) : 0;
            return (
              <div key={l.id} className="rounded-xl border border-line bg-white px-4 py-3">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium">
                    {l.no}. {l.title}
                  </span>
                  <span className="tabular shrink-0 text-muted">
                    {l.right}/{l.total}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper">
                  <div
                    className={cx("h-full rounded-full", p >= 85 ? "bg-good" : p >= 65 ? "bg-gilt" : "bg-wrong")}
                    style={{ width: `${p}%` }}
                  />
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* الأسئلة */}
      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[0.95rem] font-semibold">الأسئلة بالترتيب الذي ظهرت به للطالب</h2>
          <div className="grid w-full grid-cols-4 rounded-lg border border-line bg-white p-0.5 text-sm sm:flex sm:w-auto">
            {FILTERS.map(([k, label]) => (
              <Link
                key={k}
                href={k === "all" ? base : `${base}?show=${k}`}
                replace
                scroll={false}
                className={cx(
                  "rounded-md px-3 py-1.5 text-center whitespace-nowrap",
                  filter === k ? "bg-ink text-white" : "text-muted hover:text-ink",
                )}
              >
                {label}
                {k !== "all" && <span className="tabular ms-1 text-xs opacity-75">{counts[k]}</span>}
              </Link>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-6 py-10 text-center text-sm text-muted">
            لا توجد أسئلة في هذا التصنيف.
          </p>
        ) : (
          <ol className="space-y-3">
            {visible.map(({ q, n, state }) => {
              const picked = attempt.answers[q.id];
              const order = attempt.optionOrders[q.id] ?? [0, 1, 2, 3];
              return (
                <li key={q.id} className="overflow-hidden rounded-xl border border-line bg-white">
                  <div className="flex items-start gap-3 px-4 pb-3 pt-4">
                    <span
                      className={cx(
                        "mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-md",
                        state === "right" ? "bg-good-50 text-good" : state === "wrong" ? "bg-wrong-50 text-wrong" : "bg-paper text-muted",
                      )}
                      aria-label={state === "right" ? "صحيحة" : state === "wrong" ? "خاطئة" : "لم يُجب"}
                    >
                      {state === "right" ? (
                        <CheckIcon size={16} strokeWidth={2.2} />
                      ) : state === "wrong" ? (
                        <XIcon size={15} strokeWidth={2.2} />
                      ) : (
                        <span className="text-xs">—</span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="whitespace-pre-line font-naskh text-[1.15rem] leading-[1.95]">
                        <span className="tabular me-1 font-sans text-sm text-muted">{n}.</span>
                        {q.text}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">الدرس {lessonNo.get(q.lessonId)}</p>
                    </div>
                  </div>
                  <ul className="space-y-1 px-3 pb-3">
                    {order.map((oi, pos) => {
                      const correct = oi === q.correctIndex;
                      const mine = oi === picked;
                      return (
                        <li
                          key={oi}
                          className={cx(
                            "flex items-center gap-3 rounded-md px-3 py-2",
                            correct ? "bg-good-50 text-good" : mine ? "bg-wrong-50 text-wrong" : "text-muted",
                          )}
                        >
                          <span className="w-4 shrink-0 text-sm font-semibold">{LETTERS[pos]}</span>
                          <span className="min-w-0 flex-1 font-naskh text-[1.05rem] leading-relaxed">{q.options[oi]}</span>
                          {correct && mine && <span className="shrink-0 text-xs font-medium">إجابته، صحيحة</span>}
                          {correct && !mine && <span className="shrink-0 text-xs font-medium">الصحيحة</span>}
                          {mine && !correct && <span className="shrink-0 text-xs font-medium">إجابته</span>}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="mt-8 flex flex-wrap gap-2">
        <ButtonLink href={`/teacher/students/${student.id}`} variant="secondary">
          ملف الطالب
        </ButtonLink>
        <ButtonLink href={`/teacher/exams/${exam.id}`} variant="ghost">
          نتائج الاختبار
        </ButtonLink>
      </div>
    </div>
  );
}

function Count({
  label,
  value,
  tone,
  className,
}: {
  label: string;
  value: number;
  tone?: "good" | "wrong";
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col justify-center px-4 py-4 text-center", className)}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd
        className={cx(
          "tabular mt-1 text-2xl font-semibold",
          tone === "good" && "text-good",
          tone === "wrong" && "text-wrong",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="tabular mt-1 font-semibold">{value}</dd>
    </div>
  );
}
