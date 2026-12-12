import Link from "next/link";
import { studentsOverview } from "@/lib/services/stats";
import { addStudentAction } from "@/app/actions/teacher";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Badge, ButtonLink, Empty, Field, Input, PageHeader, Panel, Pct, Select, cx } from "@/components/ui";
import { formatShortDate } from "@/lib/time";
import { PasswordReveal } from "@/components/password-reveal";

export default async function StudentsPage({ searchParams }: PageProps<"/teacher/students">) {
  const { g, q } = await searchParams;
  const filter = g === "male" || g === "female" ? g : "all";
  const query = typeof q === "string" ? q.trim() : "";
  const { rows } = await studentsOverview();
  const shown = rows
    .filter((r) => filter === "all" || r.student.gender === filter)
    .filter((r) => !query || r.student.fullName.includes(query))
    .sort((a, b) => (a.overallRank ?? 9999) - (b.overallRank ?? 9999) || a.student.fullName.localeCompare(b.student.fullName, "ar"));
  const males = rows.filter((r) => r.student.gender === "male").length;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="الطلاب"
        sub={`${males} طالب و ${rows.length - males} طالبة`}
        actions={
          <ButtonLink href="/teacher/students/passwords" variant="secondary" download className="flex-1 sm:flex-none">
            تنزيل الأسماء وكلمات السر (Excel)
          </ButtonLink>
        }
      />

      <div className="grid gap-8 xl:grid-cols-[1fr_340px] xl:gap-6">
        <section className="min-w-0">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <form className="flex-1" role="search">
              {filter !== "all" && <input type="hidden" name="g" value={filter} />}
              <Input name="q" type="search" defaultValue={query} placeholder="ابحث بالاسم" />
            </form>
            <div className="grid grid-cols-3 rounded-lg border border-line bg-white p-0.5 text-sm sm:flex">
              {(
                [
                  ["all", "الكل"],
                  ["male", "طلاب"],
                  ["female", "طالبات"],
                ] as const
              ).map(([k, label]) => (
                <Link
                  key={k}
                  href={`/teacher/students${k === "all" ? "" : `?g=${k}`}`}
                  className={cx(
                    "rounded-md px-4 py-2 text-center transition-colors",
                    filter === k ? "bg-ink text-white" : "text-muted hover:text-ink",
                  )}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>

          {shown.length === 0 ? (
            <Empty>{query ? "لا يوجد اسم يطابق البحث." : "لا يوجد طلاب. أضفهم من النموذج."}</Empty>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
              {shown.map((r) => (
                <li key={r.student.id} className="flex items-center hover:bg-ink-50/40">
                  <Link
                    href={`/teacher/students/${r.student.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3 py-3 ps-4 sm:ps-5"
                  >
                    <span className="tabular w-6 shrink-0 text-center text-sm font-semibold text-muted">
                      {r.overallRank ?? "—"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-text">{r.student.fullName}</span>
                        {!r.student.active && <Badge tone="muted">موقوف</Badge>}
                      </div>
                      <div className="mt-0.5 text-xs text-muted">
                        {r.student.gender === "male" ? "طالب" : "طالبة"}، الاختبارات:{" "}
                        <span className="tabular">{r.examsTaken}</span>
                        {r.lastActivity && (
                          <span className="hidden sm:inline">
                            ، آخر نشاط <span className="tabular">{formatShortDate(r.lastActivity)}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <Pct value={r.average} />
                  </Link>
                  <PasswordReveal studentId={r.student.id} className="pe-2 ps-1 sm:pe-3" />
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <Panel title="إضافة طالب">
            <ActionForm action={addStudentAction} className="space-y-3">
              <Field label="الاسم الكامل">
                <Input name="fullName" required />
              </Field>
              <Field label="الجنس">
                <Select name="gender" required defaultValue="">
                  <option value="" disabled>
                    اختر
                  </option>
                  <option value="male">طالب</option>
                  <option value="female">طالبة</option>
                </Select>
              </Field>
              <Field label="كلمة السر" hint="اتركها فارغة لتوليد رقم من 4 خانات">
                <Input name="password" dir="ltr" autoComplete="off" />
              </Field>
              <SubmitButton className="w-full">إضافة</SubmitButton>
            </ActionForm>
          </Panel>
        </div>
      </div>
    </div>
  );
}
