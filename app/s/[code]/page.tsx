import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { repo } from "@/lib/data";
import { getStudent } from "@/lib/auth";
import { genderForCode } from "@/lib/login-links";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/app/login/login-form";

// الروابط سرية: ما بدنا محركات البحث تفهرسها
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function GenderLoginPage({ params }: PageProps<"/s/[code]">) {
  const { code } = await params;
  const gender = await genderForCode(code);
  if (!gender) notFound();
  if (await getStudent()) redirect("/student");

  const [settings, students] = await Promise.all([
    repo.getSettings(),
    repo.listStudents({ gender, activeOnly: true }),
  ]);

  return (
    <AuthShell
      title={settings.platformName}
      sub={gender === "male" ? "دخول الطلاب، تربية إسلامية توجيهي" : "دخول الطالبات، تربية إسلامية توجيهي"}
      footer="نسيت كلمة السر؟ راجع المعلم."
    >
      <LoginForm code={code} names={students.map((s) => ({ id: s.id, name: s.fullName }))} />
    </AuthShell>
  );
}
