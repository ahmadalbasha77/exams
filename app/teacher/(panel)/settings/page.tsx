import { headers } from "next/headers";
import { repo } from "@/lib/data";
import { changeTeacherPasswordAction, regenerateLinkAction, saveSettingsAction } from "@/app/actions/teacher";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/forms";
import { CopyField } from "@/components/copy-field";
import { Field, Input, Notice, PageHeader, Panel, Select } from "@/components/ui";

export default async function SettingsPage() {
  const settings = await repo.getSettings();
  const mock = process.env.DATA_SOURCE !== "supabase";
  const h = await headers();
  const origin =
    process.env.APP_URL?.replace(/\/$/, "") ||
    `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const links = [
    { gender: "male", label: "رابط الطلاب", url: `${origin}/s/${settings.maleLinkCode}` },
    { gender: "female", label: "رابط الطالبات", url: `${origin}/s/${settings.femaleLinkCode}` },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="الإعدادات" />
      <div className="space-y-6">
        {mock && (
          <Notice tone="gilt">
            المنصة تعمل الآن في وضع تجريبي، والبيانات محفوظة في ملف محلي. للتشغيل الحقيقي اربطها بـ Supabase (التعليمات في
            ملف README).
          </Notice>
        )}

        <Panel title="روابط دخول الطلاب">
          <p className="mb-4 text-sm text-muted">
            كل رابط يعرض أسماء جنس واحد فقط. أرسل رابط الطلاب لمجموعة الطلاب، ورابط الطالبات لمجموعة الطالبات. تحتوي الروابط
            على رمز عشوائي، فلا يستطيع أحد تخمين الرابط الآخر.
          </p>
          <div className="space-y-5">
            {links.map((l) => (
              <div key={l.gender}>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{l.label}</span>
                  <form action={regenerateLinkAction}>
                    <input type="hidden" name="gender" value={l.gender} />
                    <ConfirmButton
                      variant="ghost"
                      size="sm"
                      message={`تغيير ${l.label}؟ سيتوقف الرابط القديم عن العمل، وعليك إرسال الرابط الجديد.`}
                    >
                      تغيير الرابط
                    </ConfirmButton>
                  </form>
                </div>
                <CopyField value={l.url} />
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted">إذا وصل رابط إلى غير أصحابه، اضغط &quot;تغيير الرابط&quot; وأرسل الجديد.</p>
        </Panel>

        <Panel title="الإعدادات العامة">
          <ActionForm action={saveSettingsAction} className="space-y-4">
            <Field label="اسم المنصة" hint="يظهر للطلاب في صفحة الدخول">
              <Input name="platformName" defaultValue={settings.platformName} required />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="مدة الاختبار الافتراضية (دقيقة)">
                <Input name="defaultDuration" type="number" min={1} max={600} defaultValue={settings.defaultDurationMinutes} />
              </Field>
              <Field label="عدد الأسئلة الافتراضي من كل درس">
                <Input name="defaultPerLesson" type="number" min={1} max={200} defaultValue={settings.defaultQuestionsPerLesson} />
              </Field>
            </div>
            <Field label="عند السماح بإعادة الاختبار، أي علامة تُعتمد؟" hint="تبقى جميع المحاولات محفوظة في كل الأحوال">
              <Select name="retakePolicy" defaultValue={settings.retakePolicy}>
                <option value="latest">آخر محاولة</option>
                <option value="highest">أعلى علامة</option>
                <option value="first">أول محاولة</option>
              </Select>
            </Field>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line px-4 py-3.5 has-[:checked]:border-ink/30 has-[:checked]:bg-ink-50/40">
              <input
                type="checkbox"
                name="showLeaderboard"
                defaultChecked={settings.showLeaderboard}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#13392f]"
              />
              <span>
                <span className="block text-sm font-medium text-text">إظهار لوحة الشرف للطلاب</span>
                <span className="mt-0.5 block text-xs leading-5 text-muted">
                  أعلى 3 معدلات، وأعلى 3 علامات في آخر اختبار، وترتيب الطالب نفسه. يرى الطالب ترتيب الطلاب، وترى الطالبة ترتيب الطالبات.
                </span>
              </span>
            </label>
            <SubmitButton>حفظ الإعدادات</SubmitButton>
          </ActionForm>
        </Panel>

        <Panel title="حساب المعلم">
          <ActionForm action={changeTeacherPasswordAction} className="space-y-3">
            <Field label="البريد الإلكتروني للدخول">
              <Input name="email" type="email" dir="ltr" defaultValue={settings.teacherEmail} autoComplete="username" required />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="كلمة السر الجديدة" hint="اتركها فارغة إن لم ترد تغييرها. 8 أحرف على الأقل">
                <Input name="next" type="password" dir="ltr" autoComplete="new-password" minLength={8} />
              </Field>
              <Field label="تأكيد كلمة السر الجديدة">
                <Input name="confirm" type="password" dir="ltr" autoComplete="new-password" />
              </Field>
            </div>
            <Field label="كلمة السر الحالية" hint="مطلوبة لتأكيد أي تغيير">
              <Input name="current" type="password" dir="ltr" autoComplete="current-password" required />
            </Field>
            <SubmitButton variant="secondary">حفظ</SubmitButton>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
