import { redirect } from "next/navigation";
import { isTeacher } from "@/lib/auth";
import { repo } from "@/lib/data";
import { SCHOOL_NAME, TEACHER_NAME } from "@/lib/school";
import { AuthShell } from "@/components/auth-shell";
import { TeacherLoginForm } from "./form";

export default async function TeacherLoginPage() {
  if (await isTeacher()) redirect("/teacher");
  const settings = await repo.getSettings();
  return (
    <AuthShell
      title="لوحة المعلم"
      sub={settings.platformName}
      credit={{ teacher: TEACHER_NAME, school: SCHOOL_NAME }}
    >
      <TeacherLoginForm />
    </AuthShell>
  );
}
