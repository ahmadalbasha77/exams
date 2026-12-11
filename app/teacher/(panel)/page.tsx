import Link from "next/link";
import { repo, type Exam } from "@/lib/data";
import { examPhase } from "@/lib/services/exams";
import { examResults, honorBoard, studentsOverview } from "@/lib/services/stats";
import { HonorBoardView } from "@/components/honor-board";
import { ColumnChart, countTicks } from "@/components/charts";
import { addDays, formatDate, formatDayMonth, formatTime, formatWeekday, isoToLocal, nowMs, todayLocal } from "@/lib/time";
import { Badge, ButtonLink, Folio, Pct, SectionTitle, cx } from "@/components/ui";
import { ArrowNextIcon } from "@/components/icons";

export default async function TeacherDashboard() {
  const [exams, overview, lessons, settings] = await Promise.all([
    repo.listExams(),
    studentsOverview(),
    repo.listLessons(),
    repo.getSettings(),
  ]);
  const now = nowMs();
  const nowIso = new Date(now).toISOString();
  const today = todayLocal();
  const lessonNo = new Map(lessons.map((l, i) => [l.id, i + 1]));
  const lessonsOf = (ids: string[]) => {
    const n = ids.map((id) => lessonNo.get(id)).filter(Boolean);
    return n.length ? `الدروس ${n.join(" و")}` : "";
  };

  const byStart = [...exams].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const todays = byStart.filter((e) => isoToLocal(e.startsAt).date === today || examPhase(e) === "open");
  const future = byStart.filter((e) => !todays.includes(e) && Date.parse(e.startsAt) > now);
  const closed = byStart.filter((e) => e.published && examPhase(e) === "closed");
  const lastClosed = closed.at(-1);

  const chartExams = closed.slice(-8);
  const [todayResults, lastResult, board, chartResults] = await Promise.all([
    Promise.all(todays.map((e) => examResults(e.id))),
    lastClosed && !todays.includes(lastClosed) ? examResults(lastClosed.id) : Promise.resolve(null),
    honorBoard({ limit: 3 }),
    Promise.all(chartExams.map((e) => examResults(e.id))),
  ]);

  // لو ما في اختبار اليوم، الاختبار الجاي بياخد مكان الصدارة
  const next = todays.length === 0 ? future[0] : undefined;
  const upcoming = future.filter((e) => e !== next).slice(0, 4);

  const active = overview.rows.filter((r) => r.student.active);
  const males = active.filter((r) => r.student.gender === "male").length;
  const averages = active.map((r) => r.average).filter((a): a is number => a !== null);
  const classAvg = averages.length
    ? Math.round((averages.reduce((s, a) => s + a, 0) / averages.length) * 10) / 10
    : null;
  // أقل المعدلات، بدون اللي ظاهرين بلوحة الشرف
  const honorIds = new Set(board.topAverage.map((e) => e.studentId));
  const weakest = active
    .filter((r) => r.average !== null && r.average < 70 && !honorIds.has(r.student.id))
    .sort((a, b) => a.average! - b.average!)
    .slice(0, 5);

  // الرسم 1: متوسط الصف في كل اختبار سكّر
  const examColumns = chartResults.map((r, i) => ({
    key: chartExams[i].id,
    label: chartExams[i].title,
    value: r?.summary.average ?? null,
    note:
      r && r.summary.average !== null ? (
        <>
          المتوسط <span dir="ltr">{r.summary.average}%</span>، سلّم {r.summary.submitted} من {r.summary.total}
        </>
      ) : undefined,
    href: `/teacher/exams/${chartExams[i].id}`,
  }));
  // الرسم 2: كم طالب بكل فئة معدل
  const bands = [
    { key: "b0", label: "تحت 50", min: 0, max: 50 },
    { key: "b50", label: "50–59", min: 50, max: 60 },
    { key: "b60", label: "60–69", min: 60, max: 70 },
    { key: "b70", label: "70–79", min: 70, max: 80 },
    { key: "b80", label: "80–89", min: 80, max: 90 },
    { key: "b90", label: "90+", min: 90, max: 101 },
  ].map((b) => ({ ...b, count: averages.filter((a) => a >= b.min && a < b.max).length }));
  const bandScale = countTicks(Math.max(...bands.map((b) => b.count)));
  const word = (n: number) => (n === 1 ? "طالب واحد" : n === 2 ? "طالبين" : n <= 10 ? `${n} طلاب` : `${n} طالب`);

  const relDay = (iso: string) => {
    const d = isoToLocal(iso).date;
    if (d === today) return "اليوم";
    if (d === addDays(today, 1)) return "غداً";
    return formatWeekday(iso);
  };

  return (
    <div className="mx-auto max-w-5xl">
      {/* الرأس */}
      <header className="mb-7 flex flex-wrap items-end justify-between gap-x-4 gap-y-4">
        <div>
          <p className="text-sm text-muted">
            {formatWeekday(nowIso)}، <span className="tabular">{new Date(now).getFullYear()}</span>
          </p>
          <h1 className="font-naskh text-[2.1rem] font-bold leading-[1.35] text-ink sm:text-[2.6rem]">
            {formatDayMonth(nowIso)}
          </h1>
        </div>
        <ButtonLink href="/teacher/exams/new" className="w-full sm:w-auto">
          اختبار جديد
        </ButtonLink>
      </header>

      {/* الصدارة: اختبار اليوم، أو الاختبار الجاي */}
      <div className="space-y-4">
        {todayResults.map((r) => {
          if (!r) return null;
          const m = r.summary;
          const pct = m.total ? Math.round((m.submitted / m.total) * 100) : 0;
          const open = r.phase === "open";
          return (
            <Folio key={r.exam.id} className="px-5 py-6 sm:px-8 sm:py-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <Status tone={open ? "live" : "wait"}>
                    {open ? "مفتوح الآن" : r.phase === "upcoming" ? "اليوم" : r.phase === "closed" ? "انتهى" : "مسودة"}
                    <span className="tabular whitespace-nowrap text-white/55">
                      من {formatTime(r.exam.startsAt)} إلى {formatTime(r.exam.endsAt)}
                    </span>
                  </Status>
                  <h2 className="mt-2 font-naskh text-[2.1rem] font-bold leading-snug">{r.exam.title}</h2>
                  <p className="text-sm text-white/55">{lessonsOf(r.exam.lessonIds)}</p>
                </div>
                <ButtonLink
                  href={`/teacher/exams/${r.exam.id}`}
                  variant="secondary"
                  className="w-full border-transparent sm:w-auto"
                >
                  النتائج والتفاصيل
                </ButtonLink>
              </div>

              <dl className="mt-6 grid grid-cols-2 overflow-hidden rounded-lg bg-white/[0.06] md:grid-cols-4">
                <div className="col-span-2 border-b border-white/10 px-4 py-4 md:col-span-1 md:border-b-0 md:border-e">
                  <dt className="text-xs text-white/60">سلّموا</dt>
                  <dd className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="tabular text-3xl font-semibold leading-none">{m.submitted}</span>
                    <span className="tabular text-sm text-white/50">من {m.total}</span>
                  </dd>
                  <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gilt-soft" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <HeroStat label="المتوسط" value={m.average === null ? "—" : `${m.average}%`} className="border-e border-white/10" />
                <HeroStat label="لم يدخلوا" value={m.absent} className="md:border-e md:border-white/10" />
                <HeroStat
                  label={open ? "يقدّمون الآن" : "أعلى علامة"}
                  value={open ? m.inProgress : m.highest === null ? "—" : `${m.highest}%`}
                  className="col-span-2 border-t border-white/10 md:col-span-1 md:border-t-0"
                />
              </dl>
              <p className="mt-3 text-xs text-white/55">
                الطلاب: <span className="tabular">{m.male.submitted} من {m.male.total}</span>، الطالبات:{" "}
                <span className="tabular">
                  {m.female.submitted} من {m.female.total}
                </span>
              </p>
            </Folio>
          );
        })}

        {next && <NextExam exam={next} when={relDay(next.startsAt)} lessons={lessonsOf(next.lessonIds)} />}

        {todays.length === 0 && !next && (
          <Folio className="text-center sm:py-10">
            <p className="font-naskh text-2xl font-bold">لا توجد اختبارات مجدولة</p>
            <p className="mt-2 text-sm text-white/60">جهّز الاختبار القادم، وسيختار النظام الدرسين التاليين تلقائياً.</p>
            <ButtonLink href="/teacher/exams/new" variant="gilt" className="mt-6">
              أنشئ اختباراً
            </ButtonLink>
          </Folio>
        )}
      </div>

      {/* أرقام الصف */}
      <dl className="mt-5 grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-white sm:grid-cols-4">
        <Figure label="الطلاب" value={males} href="/teacher/students?g=male" className="border-e border-b sm:border-b-0" />
        <Figure
          label="الطالبات"
          value={active.length - males}
          href="/teacher/students?g=female"
          className="border-b sm:border-e sm:border-b-0"
        />
        <Figure label="اختبارات منتهية" value={closed.length} href="/teacher/exams" className="border-e" />
        <Figure label="متوسط الصف" value={classAvg === null ? "—" : `${classAvg}%`} />
      </dl>

      <section className="mt-10">
        <SectionTitle
          action={
            <Link href="/teacher/settings" className="text-sm text-muted hover:text-ink">
              {settings.showLeaderboard ? "ظاهرة للطلاب" : "مخفية عن الطلاب"}
            </Link>
          }
        >
          لوحة الشرف
        </SectionTitle>
        <HonorBoardView board={board} hrefFor={(id) => `/teacher/students/${id}`} showGender />
      </section>

      <section className="mt-10">
        <SectionTitle>الإحصائيات</SectionTitle>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-line bg-white">
            <header className="px-5 pt-4">
              <h3 className="text-sm font-semibold text-ink">متوسط الصف في كل اختبار</h3>
              <p className="text-xs text-muted">آخر {chartExams.length || ""} اختبارات منتهية. اضغط على العمود لعرض النتائج</p>
            </header>
            <ColumnChart
              title="متوسط الصف في كل اختبار"
              data={examColumns}
              max={100}
              ticks={[0, 25, 50, 75, 100]}
              format={(v) => `${v}%`}
              empty="يظهر الرسم بعد انتهاء أول اختبار."
            />
          </div>
          <div className="rounded-xl border border-line bg-white">
            <header className="px-5 pt-4">
              <h3 className="text-sm font-semibold text-ink">توزيع معدلات الطلاب</h3>
              <p className="text-xs text-muted">عدد الطلاب في كل فئة من المعدلات، من أصل {word(averages.length)} لديهم علامات</p>
            </header>
            <ColumnChart
              title="توزيع معدلات الطلاب"
              data={bands.map((b) => ({
                key: b.key,
                label: b.label,
                value: averages.length ? b.count : null,
                note: word(b.count),
              }))}
              max={bandScale.top}
              ticks={bandScale.ticks}
              format={(v) => String(v)}
              empty="يظهر الرسم بعد انتهاء أول اختبار."
            />
          </div>
        </div>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-8">
        <div className="space-y-10">
          <section>
            <SectionTitle
              action={
                <Link href="/teacher/exams" className="text-sm text-muted hover:text-ink">
                  كل الاختبارات
                </Link>
              }
            >
              الاختبارات التالية
            </SectionTitle>
            {upcoming.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-5 py-6 text-center text-sm text-muted">
                لا توجد اختبارات أخرى مجدولة.{" "}
                <Link href="/teacher/exams/new" className="font-medium text-ink underline underline-offset-4">
                  أضف اختباراً
                </Link>
              </p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
                {upcoming.map((e) => (
                  <li key={e.id}>
                    <ExamRow exam={e} lessons={lessonsOf(e.lessonIds)} when={relDay(e.startsAt)} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {lastResult && (
            <section>
              <SectionTitle>آخر اختبار</SectionTitle>
              <Link
                href={`/teacher/exams/${lastResult.exam.id}`}
                className="block rounded-xl border border-line bg-white px-5 py-4 transition-colors hover:border-ink/25"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink">{lastResult.exam.title}</div>
                    <div className="mt-0.5 text-sm text-muted">
                      {formatDate(lastResult.exam.startsAt)}، {lessonsOf(lastResult.exam.lessonIds)}
                    </div>
                  </div>
                  <ArrowNextIcon size={18} className="mt-1 shrink-0 text-muted/60" />
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4">
                  <Small label="سلّموا" value={`${lastResult.summary.submitted}/${lastResult.summary.total}`} />
                  <Small
                    label="المتوسط"
                    value={lastResult.summary.average === null ? "—" : `${lastResult.summary.average}%`}
                  />
                  <Small
                    label="لم يدخلوا"
                    value={lastResult.summary.absent}
                    tone={lastResult.summary.absent ? "wrong" : undefined}
                  />
                </dl>
              </Link>
            </section>
          )}
        </div>

        <section>
          <SectionTitle
            action={
              <Link href="/teacher/students" className="text-sm text-muted hover:text-ink">
                كل الطلاب
              </Link>
            }
          >
            بحاجة إلى متابعة
          </SectionTitle>
          {weakest.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line px-5 py-6 text-center text-sm leading-6 text-muted">
              {averages.length === 0
                ? "يظهر هنا الطلاب الذين يقل معدلهم عن 70% بعد أول اختبار."
                : "لا يوجد طالب يقل معدله عن 70%."}
            </p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
              {weakest.map((r) => (
                <li key={r.student.id}>
                  <StudentRow
                    id={r.student.id}
                    name={r.student.fullName}
                    average={r.average}
                    lead={<span className="block h-1.5 w-1.5 rounded-full bg-wrong" />}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Status({ tone, children }: { tone: "live" | "wait"; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-xs text-white/80">
      <span className={cx("h-2 w-2 rounded-full", tone === "live" ? "bg-[#7fd3a4]" : "bg-gilt-soft")} />
      {children}
    </div>
  );
}

function NextExam({ exam, when, lessons }: { exam: Exam; when: string; lessons: string }) {
  return (
    <Folio className="sm:px-8 sm:py-8">
      <Status tone="wait">الاختبار القادم</Status>
      <div className="mt-3 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
        <div className="min-w-0">
          <h2 className="font-naskh text-[2.3rem] font-bold leading-snug">{exam.title}</h2>
          <p className="text-sm text-white/55">{lessons}</p>
          <div className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <div className="font-naskh text-[1.7rem] font-bold leading-none text-gilt-soft">{when}</div>
              <div className="mt-2.5 text-xs text-white/55">{formatDate(exam.startsAt)}</div>
            </div>
            <div>
              <div className="tabular text-2xl font-semibold leading-none">
                {formatTime(exam.startsAt)} <span className="text-white/40">–</span> {formatTime(exam.endsAt)}
              </div>
              <div className="mt-2.5 text-xs text-white/55">
                {exam.questionIds.length} سؤال، {exam.durationMinutes} دقيقة
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <ButtonLink
            href={`/teacher/exams/${exam.id}`}
            variant="secondary"
            className="flex-1 border-transparent md:flex-none"
          >
            التفاصيل
          </ButtonLink>
          <ButtonLink
            href={`/teacher/exams/${exam.id}/edit`}
            variant="ghost"
            className="flex-1 border border-white/25 text-white! hover:bg-white/10! md:flex-none"
          >
            تعديل
          </ButtonLink>
        </div>
      </div>
      {!exam.published && (
        <p className="mt-5 rounded-md bg-white/8 px-3 py-2 text-xs text-gilt-soft">
          مسودة: لا يراه الطلاب حتى تنشره.
        </p>
      )}
    </Folio>
  );
}

function ExamRow({ exam, lessons, when }: { exam: Exam; lessons: string; when: string }) {
  const [day, ...month] = formatDayMonth(exam.startsAt).split(" ");
  return (
    <Link href={`/teacher/exams/${exam.id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-ink-50/40">
      <div className="grid h-12 w-12 shrink-0 place-content-center rounded-lg bg-paper text-center">
        <div className="tabular text-lg font-semibold leading-none text-ink">{day}</div>
        <div className="mt-1 text-[0.6rem] leading-none text-muted">{month.join(" ")}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{exam.title}</span>
          {!exam.published && <Badge tone="muted">مسودة</Badge>}
        </div>
        <div className="mt-0.5 truncate text-sm text-muted">
          {when}، <span className="tabular">{formatTime(exam.startsAt)}</span>
          {lessons && <>، {lessons}</>}
        </div>
      </div>
      <ArrowNextIcon size={18} className="shrink-0 text-muted/50" />
    </Link>
  );
}

function StudentRow({
  id,
  name,
  average,
  lead,
}: {
  id: string;
  name: string;
  average: number | null;
  lead: React.ReactNode;
}) {
  return (
    <Link href={`/teacher/students/${id}`} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-ink-50/40">
      <span className="grid w-6 shrink-0 place-items-center">{lead}</span>
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <Pct value={average} />
    </Link>
  );
}

function Figure({
  label,
  value,
  href,
  className,
}: {
  label: string;
  value: React.ReactNode;
  href?: string;
  className?: string;
}) {
  const body = (
    <>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="tabular mt-2 text-2xl font-semibold leading-none text-text">{value}</dd>
    </>
  );
  return (
    <div className={cx("border-line", className)}>
      {href ? (
        <Link href={href} className="block px-4 py-4 transition-colors hover:bg-ink-50/40 sm:px-5">
          {body}
        </Link>
      ) : (
        <div className="px-4 py-4 sm:px-5">{body}</div>
      )}
    </div>
  );
}

function HeroStat({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cx("px-4 py-4", className)}>
      <dt className="text-xs text-white/60">{label}</dt>
      <dd className="tabular mt-1.5 text-2xl font-semibold leading-none">{value}</dd>
    </div>
  );
}

function Small({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "wrong" }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cx("tabular mt-1 text-lg font-semibold", tone === "wrong" && "text-wrong")}>{value}</dd>
    </div>
  );
}
