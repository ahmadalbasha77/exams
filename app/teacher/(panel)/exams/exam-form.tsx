"use client";

import { useState } from "react";
import { TimeSelect } from "@/components/time-select";
import { saveExamAction } from "@/app/actions/teacher";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, Input, Notice, cx } from "@/components/ui";
import { groupByUnit } from "@/lib/units";
import type { LessonOption } from "./lessons-with-counts";

export interface ExamFormValues {
  id?: string;
  title: string;
  date: string;
  from: string;
  to: string;
  duration: number;
  lessonIds: string[];
  perLesson: number;
  shuffleOptions: boolean;
  showReview: boolean;
  published: boolean;
}

export function ExamForm({
  values,
  lessons,
  locked,
}: {
  values: ExamFormValues;
  lessons: LessonOption[];
  /** الاختبار فيه محاولات: ما بنقدر نغيّر الأسئلة */
  locked: boolean;
}) {
  const [selected, setSelected] = useState<string[]>(values.lessonIds);
  const [perLesson, setPerLesson] = useState(values.perLesson);
  const [date, setDate] = useState(values.date);
  const total = lessons
    .filter((l) => selected.includes(l.id))
    .reduce((s, l) => s + Math.min(l.count, perLesson), 0);
  const short = lessons.filter((l) => selected.includes(l.id) && l.count < perLesson);

  return (
    <ActionForm action={saveExamAction} className="space-y-6">
      {values.id && <input type="hidden" name="id" value={values.id} />}

      <section className="space-y-4 rounded-xl border border-line bg-white p-5">
        <h2 className="font-semibold">المعلومات والموعد</h2>
        <Field label="اسم الاختبار" hint="هذا الاسم الذي يراه الطالب. المقترح: رقم الاختبار وأسماء دروسه.">
          <Input name="title" defaultValue={values.title} required placeholder="مثال: 1. واجب الإنسان تجاه خالقه، شكر النعم" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="التاريخ" hint={spellDate(date)}>
            <Input type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="يفتح الساعة">
            <TimeSelect name="from" defaultValue={values.from} label="يفتح الساعة" />
          </Field>
          <Field label="يغلق الساعة">
            <TimeSelect name="to" defaultValue={values.to} label="يغلق الساعة" />
          </Field>
          <Field label="مدة الاختبار (دقيقة)" hint="لكل طالب من لحظة البدء">
            <Input type="number" name="duration" min={1} max={600} defaultValue={values.duration} required />
          </Field>
        </div>
        <p className="text-xs text-muted">
          يستطيع الطالب البدء في أي وقت بين الفتح والإغلاق، وإذا بدأ متأخراً ينتهي وقته عند الإغلاق.
        </p>
      </section>

      <section className="space-y-4 rounded-xl border border-line bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">الدروس والأسئلة</h2>
          <span className="text-sm text-muted">
            مجموع الأسئلة: <span className="tabular font-semibold text-text">{total}</span>
          </span>
        </div>
        {locked && (
          <Notice tone="gilt">
            قدّم بعض الطلاب هذا الاختبار، لذلك الأسئلة مقفلة. يمكنك تعديل الموعد والمدة والإعدادات.
          </Notice>
        )}
        <fieldset disabled={locked} className="space-y-4">
          {groupByUnit(lessons).map((g) => (
            <div key={g.unit}>
              <h3 className="mb-2 text-xs font-semibold text-muted">{g.unit}</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {g.items.map((l) => {
                  const on = selected.includes(l.id);
                  return (
                    <label
                      key={l.id}
                      className={cx(
                        "flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-4 py-3",
                        on ? "border-ink bg-ink-50" : "border-line",
                        locked && "cursor-not-allowed opacity-70",
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          name="lessonIds"
                          value={l.id}
                          checked={on}
                          onChange={(e) =>
                            setSelected((s) => (e.target.checked ? [...s, l.id] : s.filter((x) => x !== l.id)))
                          }
                          className="h-4 w-4 accent-[var(--color-ink)]"
                        />
                        <span>
                          <span className="block text-sm font-medium">
                            <span className="tabular text-muted">{l.no}. </span>
                            {l.title}
                          </span>
                          {l.examCount > 0 && (
                            <span className="block text-xs text-muted">
                              {l.examCount === 1 ? "استُخدم في اختبار سابق" : `استُخدم في ${l.examCount} اختبارات`}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="tabular shrink-0 text-xs text-muted">{l.count} سؤال</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
          {lessons.length === 0 && <p className="text-sm text-muted">أضف دروساً وأسئلة أولاً من صفحة الدروس.</p>}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="عدد الأسئلة من كل درس">
              <Input
                type="number"
                name="perLesson"
                min={1}
                max={200}
                value={perLesson}
                onChange={(e) => setPerLesson(Number(e.target.value) || 1)}
              />
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" name="randomPick" className="h-4 w-4 accent-[var(--color-ink)]" />
              اختيار الأسئلة عشوائياً من الدرس
            </label>
            {values.id && (
              <label className="flex items-center gap-2 self-end pb-2 text-sm">
                <input type="checkbox" name="repick" className="h-4 w-4 accent-[var(--color-ink)]" />
                أعد اختيار الأسئلة
              </label>
            )}
          </div>
          {short.length > 0 && (
            <p className="text-xs text-gilt">
              {short.map((l) => l.title).join("، ")}: عدد الأسئلة المتوفرة أقل من المطلوب، لذا سيُستخدم المتوفر.
            </p>
          )}
        </fieldset>
        {locked && values.lessonIds.map((id) => <input key={id} type="hidden" name="lessonIds" value={id} />)}
      </section>

      <section className="space-y-3 rounded-xl border border-line bg-white p-5">
        <h2 className="font-semibold">الإعدادات</h2>
        <Toggle name="shuffleOptions" defaultChecked={values.shuffleOptions} label="خلط ترتيب الخيارات" hint="ترتيب الأسئلة دائماً مختلف لكل طالب" />
        <Toggle name="showReview" defaultChecked={values.showReview} label="الطالب يراجع إجاباته فور التسليم" hint="بعد التسليم يرى علامته وكل سؤال: إجابته، والإجابة الصحيحة، والشرح إن وُجد" />
        <Toggle name="published" defaultChecked={values.published} label="منشور" hint="لا يظهر الاختبار غير المنشور للطلاب" />
      </section>

      <div className="flex justify-end">
        <SubmitButton size="lg">{values.id ? "حفظ التعديلات" : "إنشاء الاختبار"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

function Toggle({ name, label, hint, defaultChecked }: { name: string; label: string; hint?: string; defaultChecked: boolean }) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 h-4 w-4 accent-[var(--color-ink)]" />
      <span>
        {label}
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}

/** "2026-12-12" => "السبت، 12 ديسمبر 2026" (حتى ما يلتبس ترتيب اليوم والشهر بحقل التاريخ) */
function spellDate(d: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return undefined;
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn-ca-gregory", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${d}T12:00:00Z`));
}
