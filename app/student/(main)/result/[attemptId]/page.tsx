import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { ExamError, loadOwnAttempt, percent } from "@/lib/services/exams";
import { formatDateTime, formatDuration } from "@/lib/time";
import { Octagram } from "@/components/octagram";
import { ButtonLink, Folio, Notice, SectionTitle, cx, scoreTone } from "@/components/ui";
import { CheckIcon, XIcon } from "@/components/icons";

const LETTERS = ["أ", "ب", "ج", "د"];

export default async function ResultPage({ params, searchParams }: PageProps<"/student/result/[attemptId]">) {
  const student = await requireStudent();
  const { attemptId } = await params;
  const { show } = await searchParams;
  let data;
  try {
    data = await loadOwnAttempt(attemptId, student.id);
  } catch (e) {
    if (e instanceof ExamError) notFound();
    throw e;
  }
  const { attempt, exam, questions } = data;
  if (attempt.status !== "submitted") redirect(`/student/exam/${attempt.id}`);

  const pct = percent(attempt);
  const tone = scoreTone(pct);
  const took = attempt.submittedAt ? Date.parse(attempt.submittedAt) - Date.parse(attempt.startedAt) : null;
  const ordered = attempt.questionOrder.map((id) => questions.get(id)).filter((q) => !!q);
  const wrongCount = ordered.filter((q) => attempt.answers[q.id] !== undefined && attempt.answers[q.id] !== q.correctIndex).length;
  const blankCount = ordered.filter((q) => attempt.answers[q.id] === undefined).length;
  const onlyMistakes = show === "mistakes";
  const numbered = ordered.map((q, i) => ({ q, n: i + 1 }));
  const visible = onlyMistakes ? numbered.filter(({ q }) => attempt.answers[q.id] !== q.correctIndex) : numbered;
  const verdict = tone === "right" ? "أداء ممتاز" : tone === "gilt" ? "أداء جيد" : "يحتاج إلى مراجعة";

  return (
    <div className="space-y-8">
      <Folio className="text-center">
        <p className="text-sm text-white/60">{exam.title}</p>
        <div className="mt-5 flex justify-center text-gilt-soft">
          <Octagram size={148}>
            <span className="block text-white">
              <span className="block text-[2.4rem] font-semibold leading-none">{attempt.score}</span>
              <span className="mt-1 block text-sm font-normal text-white/60">من {attempt.total}</span>
            </span>
          </Octagram>
        </div>
        <p className="mt-4 font-naskh text-xl font-bold">{verdict}</p>
        <p className="tabular mt-1 text-sm text-white/60">{pct}%</p>

        <dl className="mx-auto mt-6 grid max-w-sm grid-cols-3 border-t border-white/12 pt-5">
          <div>
            <dt className="text-xs text-white/55">صحيحة</dt>
            <dd className="tabular mt-1 text-xl font-semibold text-[#8fdcb0]">{attempt.score}</dd>
          </div>
          <div className="border-x border-white/12">
            <dt className="text-xs text-white/55">خاطئة</dt>
            <dd className="tabular mt-1 text-xl font-semibold text-[#f3a59d]">{wrongCount}</dd>
          </div>
          <div>
            <dt className="text-xs text-white/55">بدون إجابة</dt>
            <dd className="tabular mt-1 text-xl font-semibold">{blankCount}</dd>
          </div>
        </dl>
        <p className="mt-5 text-xs text-white/45">
          {attempt.submittedAt && <>سلّمت {formatDateTime(attempt.submittedAt)}</>}
          {took !== null && (
            <>
              {" "}
              خلال <span className="tabular">{formatDuration(took)}</span> دقيقة
            </>
          )}
        </p>
      </Folio>

      {!exam.showReview ? (
        <Notice>مراجعة الإجابات غير متاحة لهذا الاختبار.</Notice>
      ) : (
        <section>
          <SectionTitle
            action={
              <div className="flex rounded-lg border border-line bg-white p-0.5 text-sm">
                <FilterLink href="?" active={!onlyMistakes}>
                  الكل
                </FilterLink>
                <FilterLink href="?show=mistakes" active={onlyMistakes}>
                  أخطائي <span className="tabular">({wrongCount + blankCount})</span>
                </FilterLink>
              </div>
            }
          >
            مراجعة الإجابات
          </SectionTitle>

          {visible.length === 0 && (
            <p className="rounded-xl border border-line bg-white px-6 py-10 text-center text-sm text-muted">
              لا توجد أخطاء، جميع إجاباتك صحيحة.
            </p>
          )}

          <ol className="space-y-3">
            {visible.map(({ q, n }) => {
              const picked = attempt.answers[q.id];
              const isRight = picked === q.correctIndex;
              const blank = picked === undefined;
              const order = attempt.optionOrders[q.id] ?? [0, 1, 2, 3];
              return (
                <li key={q.id} className="overflow-hidden rounded-xl border border-line bg-white">
                  <div className="flex items-start gap-3 px-4 pb-3 pt-4">
                    <span
                      className={cx(
                        "mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-md",
                        isRight ? "bg-good-50 text-good" : blank ? "bg-paper text-muted" : "bg-wrong-50 text-wrong",
                      )}
                      aria-label={isRight ? "صحيحة" : blank ? "بدون إجابة" : "خاطئة"}
                    >
                      {isRight ? <CheckIcon size={16} strokeWidth={2.2} /> : blank ? <span className="text-xs">—</span> : <XIcon size={15} strokeWidth={2.2} />}
                    </span>
                    <p className="min-w-0 flex-1 whitespace-pre-line font-naskh text-[1.2rem] leading-[1.95]">
                      <span className="tabular me-1 font-sans text-sm text-muted">{n}.</span>
                      {q.text}
                    </p>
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
                          <span className="min-w-0 flex-1 font-naskh text-[1.08rem] leading-relaxed">{q.options[oi]}</span>
                          {correct && <span className="shrink-0 text-xs font-medium">الصحيحة</span>}
                          {mine && !correct && <span className="shrink-0 text-xs font-medium">إجابتك</span>}
                        </li>
                      );
                    })}
                  </ul>
                  {q.explanation && (
                    <p className="border-t border-line bg-gilt-50/60 px-4 py-3 text-sm leading-6 text-text">{q.explanation}</p>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <div className="text-center">
        <ButtonLink href="/student" variant="secondary" size="lg" className="w-full sm:w-auto">
          العودة إلى الرئيسية
        </ButtonLink>
      </div>
    </div>
  );
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      replace
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={cx(
        "rounded-md px-3 py-1.5 transition-colors",
        active ? "bg-ink text-white" : "text-muted hover:text-ink",
      )}
    >
      {children}
    </Link>
  );
}
