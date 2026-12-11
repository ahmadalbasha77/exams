import Link from "next/link";
import { saveLessonAction } from "@/app/actions/teacher";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Empty, Field, Input, PageHeader, Panel } from "@/components/ui";
import { lessonsWithCounts } from "../exams/lessons-with-counts";
import { groupByUnit } from "@/lib/units";

export default async function LessonsPage() {
  const lessons = await lessonsWithCounts();
  const total = lessons.reduce((s, l) => s + l.count, 0);
  const groups = groupByUnit(lessons);
  const units = groups.map((g) => g.unit);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="الدروس والأسئلة" sub={`${lessons.length} درس، ${total} سؤال في البنك`} />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {lessons.length === 0 && <Empty>ابدأ بإضافة أول درس، بعدين أضف أسئلته.</Empty>}
          {groups.map(({ unit, items }) => (
            <section key={unit}>
              <h2 className="mb-2 text-sm font-semibold text-muted">
                {unit} <span className="font-normal">({items.length} دروس)</span>
              </h2>
              <ul className="divide-y divide-line rounded-xl border border-line bg-white">
                {items.map((l) => (
                    <li key={l.id}>
                      <Link
                        href={`/teacher/lessons/${l.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-ink-50/40"
                      >
                        <span className="font-naskh text-lg font-semibold text-ink">
                          <span className="tabular font-sans text-sm font-normal text-muted">{l.no}. </span>
                          {l.title}
                        </span>
                        <span className="tabular shrink-0 whitespace-nowrap text-sm text-muted">{l.count} سؤال</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>

        <Panel title="إضافة درس">
          <ActionForm action={saveLessonAction} className="space-y-3">
            <Field label="عنوان الدرس">
              <Input name="title" required placeholder="مثال: سورة آل عمران (190–194)" />
            </Field>
            <Field label="الوحدة" hint="اختياري، لتجميع الدروس">
              <Input name="unit" placeholder="مثال: القرآن الكريم" list="units" />
              <datalist id="units">
                {units.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </Field>
            <Field label="الترتيب">
              <Input name="sortOrder" type="number" defaultValue={lessons.length + 1} />
            </Field>
            <SubmitButton className="w-full">إضافة الدرس</SubmitButton>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
