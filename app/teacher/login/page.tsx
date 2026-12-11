import { redirect } from "next/navigation";
import { isTeacher } from "@/lib/auth";
import { repo } from "@/lib/data";
import { AuthShell } from "@/components/auth-shell";
import { TeacherLoginForm } from "./form";

export default async function TeacherLoginPage() {
  if (await isTeacher()) redirect("/teacher");
  const settings = await repo.getSettings();
  return (
    <AuthShell title="لوحة المعلم" sub={settings.platformName}>
      <TeacherLoginForm />
    </AuthShell>
  );
}
