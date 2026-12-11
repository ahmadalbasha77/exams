import Link from "next/link";
import { redirect } from "next/navigation";
import { repo } from "@/lib/data";
import { getStudent } from "@/lib/auth";
import { AuthShell } from "@/components/auth-shell";
import { LoginCodeForm } from "./code-form";

/**
 * الصفحة العامة (الرئيسية بتحوّل لهون). ما فيها أسماء: كل جنس إله رابط سري.
 * الطالب اللي ما فتح رابطه بيقدر يلصقه أو يكتب رمزه هون.
 */
export default async function LoginPage() {
  if (await getStudent()) redirect("/student");
  const settings = await repo.getSettings();
  return (
    <AuthShell
      title={settings.platformName}
      sub="تربية إسلامية، توجيهي"
      footer={
        <>
          الرابط بيوصلك من المعلم، والطلاب إلهم رابط والطالبات إلهم رابط.
          <br />
          <Link href="/teacher/login" className="mt-3 inline-block font-medium text-ink underline underline-offset-4">
            دخول المعلم
          </Link>
        </>
      }
    >
      <h2 className="text-base font-semibold text-ink">أهلاً فيك</h2>
      <p className="mb-5 mt-1 text-sm leading-6 text-muted">
        افتح رابط الدخول اللي أرسله المعلم، أو الصقه هون.
      </p>
      <LoginCodeForm />
    </AuthShell>
  );
}
