import { requireTeacher } from "@/lib/auth";
import { repo } from "@/lib/data";
import { teacherLogoutAction } from "@/app/actions/auth";
import { BrandMark } from "@/components/brand-mark";
import { LogoutIcon } from "@/components/icons";
import { TeacherSideNav, TeacherTabBar } from "./nav";

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  await requireTeacher();
  const settings = await repo.getSettings();
  const mock = process.env.DATA_SOURCE !== "supabase";
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      {/* كمبيوتر: قائمة جانبية */}
      <aside className="no-print hidden bg-ink text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col">
        <div className="flex items-center gap-3 px-5 pb-6 pt-6">
          <BrandMark size={34} on="dark" />
          <div className="min-w-0">
            <div className="truncate font-naskh text-lg font-bold leading-tight">{settings.platformName}</div>
            <div className="text-xs text-white/55">لوحة المعلم</div>
          </div>
        </div>
        <div className="flex-1 px-3">
          <TeacherSideNav />
        </div>
        <div className="border-t border-white/10 px-3 py-3">
          {mock && <p className="mb-2 px-3 text-xs text-gilt-soft">نسخة تجريبية: البيانات محلية</p>}
          <form action={teacherLogoutAction}>
            <button className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-white/65 hover:bg-white/5 hover:text-white">
              <LogoutIcon size={19} />
              تسجيل الخروج
            </button>
          </form>
        </div>
      </aside>

      {/* موبايل: شريط علوي رفيع */}
      <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-3 bg-ink px-4 text-white lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark size={26} on="dark" />
          <span className="truncate font-naskh text-[1.05rem] font-bold">{settings.platformName}</span>
          {mock && <span className="rounded bg-white/10 px-1.5 py-0.5 text-[0.65rem] text-gilt-soft">تجريبي</span>}
        </div>
        <form action={teacherLogoutAction}>
          <button aria-label="تسجيل الخروج" className="-me-2 grid h-10 w-10 place-items-center rounded-md text-white/75 hover:text-white">
            <LogoutIcon size={20} />
          </button>
        </form>
      </header>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">{children}</main>
      <TeacherTabBar />
    </div>
  );
}
