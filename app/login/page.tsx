import { redirect } from "next/navigation";
import { repo } from "@/lib/data";
import { getStudent } from "@/lib/auth";
import { BrandMark } from "@/components/brand-mark";

/** صفحة عامة بدون أسماء: الدخول يكون من رابط الطلاب أو رابط الطالبات */
export default async function LoginPage() {
  if (await getStudent()) redirect("/student");
  const settings = await repo.getSettings();
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
      <BrandMark size={64} />
      <h1 className="mt-4 font-naskh text-3xl font-bold text-ink">{settings.platformName}</h1>
      <p className="mt-4 max-w-xs text-sm leading-7 text-muted">
        ادخل من رابط الدخول اللي أرسله لك المعلم.
      </p>
    </main>
  );
}
