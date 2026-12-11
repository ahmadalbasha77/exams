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
            المنصة تعمل الآن بوضع تجريبي، والبيانات محفوظة بملف محلي. للتشغيل الحقيقي اربطها بـ Supabase (التعليمات في
            ملف README).
          </Notice>
        )}

        <Panel title="روابط دخول الطلاب">
          <p className="mb-4 text-sm text-muted">
            كل رابط بيعرض أسماء جنس واحد بس. ابعت رابط الطلاب لمجموعة الطلاب، ورابط الطالبات لمجموعة الطالبات. الروابط
            فيها رمز عشوائي فما حدا بيقدر يخمّن الرابط الثاني.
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
                      message={`تغيير ${l.label}؟ الرابط القديم رح يبطل، ولازم تبعت الجديد.`}
                    >
                      تغيير الرابط
                    </ConfirmButton>
                  </form>
                </div>
                <CopyField value={l.url} />
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted">إذا انتشر رابط عند غير أصحابه، اضغط &quot;تغيير الرابط&quot; وابعت الجديد.</p>
        </Panel>

        <Panel title="الإعدادات العامة">
          <ActionForm action={saveSettingsAction} className="space-y-4">
            <Field label="اسم المنصة" hint="يظهر للطلاب بصفحة الدخول">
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
            <Field label="عند السماح بإعادة الاختبار، أي علامة تُعتمد؟" hint="كل المحاولات بتضل محفوظة بكل الأحوال">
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
                <span className="block text-sm font-medium text-text">الطلاب يشوفوا لوحة الشرف</span>
                <span className="mt-0.5 block text-xs leading-5 text-muted">
                  أعلى 3 معدلات، وأعلى 3 علامات بآخر اختبار، وترتيب الطالب نفسه. كل طالب بيشوف ترتيب الطلاب، وكل طالبة ترتيب الطالبات.
                </span>
              </span>
            </label>
            <SubmitButton>حفظ الإعدادات</SubmitButton>
          </ActionForm>
        </Panel>

        <Panel title="حساب المعلم">
          <ActionForm action={changeTeacherPasswordAction} className="space-y-3">
            <Field label="إيميل الدخول">
              <Input name="email" type="email" dir="ltr" defaultValue={settings.teacherEmail} autoComplete="username" required />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="كلمة السر الجديدة" hint="اتركها فاضية إذا ما بدك تغيّرها. 8 أحرف على الأقل">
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
