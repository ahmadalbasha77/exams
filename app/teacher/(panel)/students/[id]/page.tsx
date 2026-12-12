import Link from "next/link";
import { PasswordReveal } from "@/components/password-reveal";
import { notFound } from "next/navigation";
import { studentProfile } from "@/lib/services/stats";
import { formatDate, formatShortDate } from "@/lib/time";
import { deleteStudentAction, resetStudentPasswordAction, updateStudentAction } from "@/app/actions/teacher";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/forms";
import { ProgressChart } from "@/components/progress-chart";
import { PrintButton } from "@/components/print-button";
import { Badge, Empty, Field, Input, PageHeader, Panel, Pct, Select, Textarea, cx } from "@/components/ui";

export default async function StudentProfilePage({ params }: PageProps<"/teacher/students/[id]">) {
  const { id } = await params;
  const profile = await studentProfile(id);
  if (!profile) notFound();
  const { student, history, mastery, summary } = profile;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={student.fullName}
        sub={
          <span className="flex items-center gap-2">
            {student.gender === "male" ? "طالب" : "طالبة"}
            {!student.active && <Badge tone="muted">موقوف</Badge>}
          </span>
        }
        actions={<PrintButton>طباعة ملف الطالب</PrintButton>}
      />

      <div className="space-y-6">
        <dl className="grid grid-cols-3 overflow-hidden rounded-xl border border-line bg-white lg:grid-cols-6 [&>div]:border-line [&>div:nth-child(-n+3)]:border-b lg:[&>div:nth-child(-n+3)]:border-b-0 [&>div:not(:nth-child(3n))]:border-e lg:[&>div:not(:nth-child(6))]:border-e">
          <Stat label="المعدل" value={summary.average === null ? "—" : `${summary.average}%`} />
          <Stat label="آخر علامة" value={summary.last === null ? "—" : `${summary.last}%`} />
          <Stat
            label="التطور"
            value={summary.trend === null ? "—" : <span dir="ltr">{`${summary.trend > 0 ? "+" : ""}${summary.trend}%`}</span>}
            tone={summary.trend === null ? undefined : summary.trend >= 0 ? "good" : "wrong"}
          />
          <Stat label="أعلى / أدنى" value={summary.best === null ? "—" : <span dir="ltr">{`${summary.worst}% – ${summary.best}%`}</span>} />
          <Stat label="قدّم" value={`${summary.examsTaken} اختبار`} />
          <Stat label="غاب عن" value={`${summary.examsMissed} اختبار`} tone={summary.examsMissed ? "wrong" : undefined} />
        </dl>

        <div className="space-y-6">
          <Panel title="تطور العلامات">
            {history.length === 0 ? (
              <Empty>لا توجد اختبارات سابقة بعد.</Empty>
            ) : (
              <ProgressChart
                points={history.map((h) => ({
                  label: formatShortDate(h.exam.startsAt),
                  title: h.exam.title,
                  value: h.percent,
                  average: h.classAverage,
                }))}
              />
            )}
          </Panel>

          <Panel title="الإتقان حسب الدرس">
            {mastery.length === 0 ? (
              <Empty>يظهر بعد أول اختبار.</Empty>
            ) : (
              <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {mastery.map((m) => {
                  const pct = Math.round(m.rate * 100);
                  const level = pct >= 85 ? "متقن" : pct >= 60 ? "متوسط" : "ضعيف";
                  return (
                    <li key={m.lesson.id}>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                        <span className="truncate">{m.lesson.title}</span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span className="tabular font-semibold">{pct}%</span>
                          <Badge tone={pct >= 85 ? "right" : pct >= 60 ? "gilt" : "wrong"}>{level}</Badge>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-paper">
                        <div
                          className={cx("h-full rounded-full", pct >= 85 ? "bg-good" : pct >= 60 ? "bg-gilt" : "bg-wrong")}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="tabular mt-1 text-xs text-muted">
                        {m.correct} صحيحة من {m.answered}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="سجل الاختبارات">
          {history.length === 0 ? (
            <Empty>لا توجد اختبارات سابقة.</Empty>
          ) : (
            <ul className="-mx-4 -my-4 divide-y divide-line sm:-mx-5 sm:-my-5">
              {[...history].reverse().map((h) => (
                <li key={h.exam.id}>
                  <Link
                    href={h.official ? `/teacher/attempts/${h.official.id}` : `/teacher/exams/${h.exam.id}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-ink-50/40 sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">
                        {h.exam.title}
                        {h.attemptsCount > 1 && <span className="ms-2 text-xs font-normal text-muted">{h.attemptsCount} محاولات</span>}
                      </div>
                      <div className="mt-0.5 text-xs text-muted">
                        {formatDate(h.exam.startsAt)}
                        {h.rank ? (
                          <>
                            ، الترتيب <span className="tabular">{h.rank} من {h.participants}</span>
                          </>
                        ) : null}
                        {h.classAverage !== null && (
                          <>
                            ، متوسط الصف <span className="tabular" dir="ltr">{h.classAverage}%</span>
                          </>
                        )}
                      </div>
                    </div>
                    {h.official ? (
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="tabular text-sm text-muted">
                          {h.official.score}/{h.official.total}
                        </span>
                        <Pct value={h.percent} />
                      </div>
                    ) : (
                      <Badge tone="wrong">غائب</Badge>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="no-print grid gap-6 lg:grid-cols-2">
          <Panel title="بيانات الطالب">
            <ActionForm action={updateStudentAction} className="space-y-3">
              <input type="hidden" name="id" value={student.id} />
              <Field label="الاسم الكامل">
                <Input name="fullName" defaultValue={student.fullName} required />
              </Field>
              <Field label="الجنس">
                <Select name="gender" defaultValue={student.gender}>
                  <option value="male">طالب</option>
                  <option value="female">طالبة</option>
                </Select>
              </Field>
              <Field label="ملاحظات المعلم">
                <Textarea name="notes" rows={3} defaultValue={student.notes ?? ""} />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="active" defaultChecked={student.active} className="h-4 w-4 accent-[var(--color-ink)]" />
                حساب فعّال (يظهر في قائمة الدخول)
              </label>
              <SubmitButton>حفظ</SubmitButton>
            </ActionForm>
          </Panel>

          <div className="space-y-6">
            <Panel title="كلمة السر">
              <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-paper px-3 py-2">
                <span className="text-sm text-muted">كلمة السر الحالية</span>
                <PasswordReveal studentId={student.id} />
              </div>
              <ActionForm action={resetStudentPasswordAction} className="space-y-3">
                <input type="hidden" name="id" value={student.id} />
                <Field label="كلمة سر جديدة" hint="اتركها فارغة لتوليد رقم من 4 خانات">
                  <Input name="password" dir="ltr" autoComplete="off" />
                </Field>
                <SubmitButton variant="secondary">تغيير كلمة السر</SubmitButton>
              </ActionForm>
            </Panel>
            <Panel title="حذف الطالب">
              <form action={deleteStudentAction} className="space-y-3">
                <input type="hidden" name="id" value={student.id} />
                <p className="text-sm text-muted">
                  يحذف هذا الإجراء جميع نتائج الطالب نهائياً. لإخفائه فقط، ألغِ &quot;حساب فعّال&quot;.
                </p>
                <ConfirmButton variant="danger" message={`حذف ${student.fullName} مع كل نتائجه نهائياً؟`}>
                  حذف نهائي
                </ConfirmButton>
              </form>
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "good" | "wrong" }) {
  return (
    <div className="min-w-0 px-3 py-3 sm:px-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cx("tabular mt-1 text-base font-semibold sm:text-lg", tone === "good" && "text-good", tone === "wrong" && "text-wrong")}>
        {value}
      </dd>
    </div>
  );
}
