import Link from "next/link";
import { requireStudent } from "@/lib/auth";
import { repo } from "@/lib/data";
import { closeExpired, percent, studentExamState, type StudentExamState } from "@/lib/services/exams";
import { addDays, formatDate, formatDayMonth, formatTime, formatWeekday, isoToLocal, todayLocal } from "@/lib/time";
import { startExamAction } from "@/app/actions/student";
import { Button, ButtonLink, Empty, Folio, Notice, SectionTitle, cx, scoreTone } from "@/components/ui";
import { ArrowNextIcon } from "@/components/icons";
import { HonorBoardView } from "@/components/honor-board";
import { honorBoard } from "@/lib/services/stats";

export default async function StudentHome({ searchParams }: PageProps<"/student">) {
  const student = await requireStudent();
  const { error } = await searchParams;
  const [settings, exams, attemptsRaw, retakes] = await Promise.all([
    repo.getSettings(),
    repo.listExams(),
    repo.listAttempts({ studentId: student.id }),
    repo.listRetakes({ studentId: student.id }),
  ]);
  const attempts = await closeExpired(attemptsRaw);
  const states = exams
    .filter((e) => e.published)
    .map((e) => studentExamState(e, attempts, retakes, settings.retakePolicy));

  const today = todayLocal();
  const current = states
    .filter((s) => s.phase === "open" || (s.phase === "upcoming" && isoToLocal(s.exam.startsAt).date === today))
    .sort((a, b) => a.exam.startsAt.localeCompare(b.exam.startsAt));
  const future = states
    .filter((s) => s.phase === "upcoming" && isoToLocal(s.exam.startsAt).date !== today)
    .sort((a, b) => a.exam.startsAt.localeCompare(b.exam.startsAt));
  // لو ما في اختبار اليوم، الاختبار الجاي بياخد مكان الصدارة
  const next = current.length === 0 ? future[0] : undefined;
  const upcoming = future.filter((s) => s !== next).slice(0, 3);
  const history = states
    .filter((s) => s.official)
    .sort((a, b) => b.exam.startsAt.localeCompare(a.exam.startsAt));

  const pcts = history.map((s) => percent(s.official!));
  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
  const best = pcts.length ? Math.max(...pcts) : null;
  const firstName = student.fullName.split(" ")[0];
  const board = settings.showLeaderboard
    ? await honorBoard({ gender: student.gender, limit: 3, meId: student.id })
    : null;

  const relDay = (iso: string) => {
    const d = isoToLocal(iso).date;
    if (d === today) return "اليوم";
    if (d === addDays(today, 1)) return "غداً";
    return formatWeekday(iso);
  };

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm text-muted">أهلاً {firstName}</p>
        <h1 className="mt-0.5 font-naskh text-[1.9rem] font-bold leading-[1.4] text-ink">{student.fullName}</h1>
      </header>

      {typeof error === "string" && <Notice tone="wrong">{error}</Notice>}

      {/* الصدارة */}
      <div className="space-y-4">
        {current.map((s) => (
          <TodayExam key={s.exam.id} state={s} />
        ))}
        {next && <NextExam state={next} when={relDay(next.exam.startsAt)} />}
        {current.length === 0 && !next && <Empty>لا توجد اختبارات مجدولة حالياً، وسيبلغك المعلم بموعد الاختبار القادم.</Empty>}
      </div>

      {/* ملخص علاماتي */}
      {avg !== null && (
        <dl className="grid grid-cols-3 overflow-hidden rounded-xl border border-line bg-white">
          <Figure label="معدلك" value={`${avg}%`} tone={avg} />
          <Figure label="أعلى علامة" value={`${best}%`} className="border-x border-line" />
          <Figure label="اختبارات قدّمتها" value={history.length} />
        </dl>
      )}

      {upcoming.length > 0 && (
        <section>
          <SectionTitle>الاختبارات القادمة</SectionTitle>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
            {upcoming.map((s) => (
              <li key={s.exam.id} className="flex items-center gap-4 px-4 py-3.5">
                <DateChip iso={s.exam.startsAt} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{s.exam.title}</div>
                  <div className="mt-0.5 text-sm text-muted">
                    {relDay(s.exam.startsAt)}، الساعة <span className="tabular">{formatTime(s.exam.startsAt)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {board && (board.topAverage.length > 0 || !!board.lastExam?.top.length) && (
        <section>
          <SectionTitle>لوحة الشرف</SectionTitle>
          <HonorBoardView board={board} meId={student.id} />
        </section>
      )}

      <section>
        <SectionTitle>نتائجي</SectionTitle>
        {history.length === 0 ? (
          <Empty>عندما تقدّم أول اختبار تظهر علامتك هنا، ويمكنك مراجعة إجاباتك.</Empty>
        ) : (
          <ul className="space-y-2.5">
            {history.map((s) => {
              const o = s.official!;
              const p = percent(o);
              return (
                <li key={s.exam.id}>
                  <Link
                    href={`/student/result/${o.id}`}
                    className="flex items-center gap-4 rounded-xl border border-line bg-white px-4 py-3.5 transition-colors hover:border-ink/25 active:bg-ink-50/50"
                  >
                    <ScoreRing value={p} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-text">{s.exam.title}</div>
                      <div className="mt-0.5 text-sm text-muted">
                        <span className="tabular">
                          {o.score} من {o.total}
                        </span>
                        ، {formatDayMonth(s.exam.startsAt)}
                      </div>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-ink">
                      راجع
                      <ArrowNextIcon size={16} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function toneText(p: number) {
  const t = scoreTone(p);
  return t === "right" ? "text-good" : t === "gilt" ? "text-gilt" : "text-wrong";
}

/** حلقة العلامة: نسبة الدائرة المعبّاة = العلامة */
function ScoreRing({ value }: { value: number }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <span className={cx("relative grid h-13 w-13 shrink-0 place-items-center", toneText(value))}>
      <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--color-paper)" strokeWidth="4" />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${(value / 100) * c} ${c}`}
        />
      </svg>
      <span className="tabular relative text-[0.8rem] font-semibold">{value}%</span>
    </span>
  );
}

function Figure({
  label,
  value,
  tone,
  className,
}: {
  label: string;
  value: React.ReactNode;
  tone?: number;
  className?: string;
}) {
  return (
    <div className={cx("px-3 py-4 text-center", className)}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cx("tabular mt-1.5 text-xl font-semibold leading-none", tone !== undefined ? toneText(tone) : "text-text")}>
        {value}
      </dd>
    </div>
  );
}

function DateChip({ iso }: { iso: string }) {
  const [day, ...month] = formatDayMonth(iso).split(" ");
  return (
    <div className="grid h-12 w-12 shrink-0 place-content-center rounded-lg bg-paper text-center">
      <div className="tabular text-lg font-semibold leading-none text-ink">{day}</div>
      <div className="mt-1 text-[0.6rem] leading-none text-muted">{month.join(" ")}</div>
    </div>
  );
}

function ExamFacts({ s }: { s: StudentExamState }) {
  return (
    <dl className="mt-6 grid grid-cols-3 overflow-hidden rounded-lg bg-white/[0.06] text-center">
      <div className="px-2 py-3.5">
        <dt className="text-xs text-white/55">الأسئلة</dt>
        <dd className="tabular mt-1 text-xl font-semibold">{s.exam.questionIds.length}</dd>
      </div>
      <div className="border-x border-white/10 px-2 py-3.5">
        <dt className="text-xs text-white/55">المدة</dt>
        <dd className="mt-1 text-xl font-semibold">
          <span className="tabular">{s.exam.durationMinutes}</span> <span className="text-sm font-normal">دقيقة</span>
        </dd>
      </div>
      <div className="px-2 py-3.5">
        <dt className="text-xs text-white/55">آخر وقت للدخول</dt>
        <dd className="tabular mt-1 text-xl font-semibold">{formatTime(s.exam.endsAt)}</dd>
      </div>
    </dl>
  );
}

function Status({ live, children }: { live: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-xs text-white/80">
      <span className={cx("h-2 w-2 rounded-full", live ? "bg-[#7fd3a4]" : "bg-gilt-soft")} />
      {children}
    </div>
  );
}

function TodayExam({ state: s }: { state: StudentExamState }) {
  const { exam } = s;
  const open = s.phase === "open";

  return (
    <Folio>
      <Status live={open}>
        {open ? "مفتوح الآن" : "اختبار اليوم"}
        <span className="tabular text-white/55">
          من {formatTime(exam.startsAt)} إلى {formatTime(exam.endsAt)}
        </span>
      </Status>
      <h2 className="mt-3 font-naskh text-[2rem] font-bold leading-snug">{exam.title}</h2>

      {!s.official && <ExamFacts s={s} />}

      <div className="mt-6">
        {s.inProgress ? (
          <ButtonLink href={`/student/exam/${s.inProgress.id}`} size="lg" variant="gilt" className="w-full">
            أكمل الاختبار
          </ButtonLink>
        ) : s.canStart ? (
          <form action={startExamAction}>
            <input type="hidden" name="examId" value={exam.id} />
            <Button size="lg" variant="gilt" className="w-full">
              {s.attempts.length > 0 ? "ابدأ المحاولة الجديدة" : "ابدأ الاختبار"}
            </Button>
            <p className="mt-3 text-center text-xs leading-5 text-white/55">
              يبدأ الوقت لحظة الضغط، ولديك محاولة واحدة.
            </p>
          </form>
        ) : s.official ? (
          <div className="flex items-center justify-between gap-4 rounded-lg bg-white/[0.06] px-4 py-4">
            <div>
              <div className="text-xs text-white/55">علامتك</div>
              <div className="tabular mt-1 text-3xl font-semibold leading-none">
                {s.official.score}
                <span className="text-base font-normal text-white/55"> من {s.official.total}</span>
              </div>
            </div>
            <ButtonLink href={`/student/result/${s.official.id}`} variant="secondary" className="border-transparent">
              راجع إجاباتك
            </ButtonLink>
          </div>
        ) : s.phase === "upcoming" ? (
          <p className="rounded-lg bg-white/[0.06] py-3.5 text-center text-sm text-white/75">
            يُفتح الساعة <span className="tabular font-semibold text-white">{formatTime(exam.startsAt)}</span>. عُد إلى
            هنا في ذلك الوقت.
          </p>
        ) : null}
      </div>
    </Folio>
  );
}

function NextExam({ state: s, when }: { state: StudentExamState; when: string }) {
  return (
    <Folio>
      <Status live={false}>الاختبار القادم</Status>
      <h2 className="mt-3 font-naskh text-[2rem] font-bold leading-snug">{s.exam.title}</h2>
      <div className="mt-4 flex items-end gap-3">
        <span className="font-naskh text-[1.7rem] font-bold leading-none text-gilt-soft">{when}</span>
        <span className="tabular pb-0.5 text-lg font-semibold leading-none">
          الساعة {formatTime(s.exam.startsAt)}
        </span>
      </div>
      <p className="mt-2 text-xs text-white/55">{formatDate(s.exam.startsAt)}</p>
      <ExamFacts s={s} />
    </Folio>
  );
}
