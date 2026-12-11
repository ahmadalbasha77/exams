import Link from "next/link";
import { requireStudent } from "@/lib/auth";
import { repo } from "@/lib/data";
import { studentLogoutAction } from "@/app/actions/auth";
import { BrandMark } from "@/components/brand-mark";
import { LogoutIcon } from "@/components/icons";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const [, settings] = await Promise.all([requireStudent(), repo.getSettings()]);
  return (
    <div className="flex flex-1 flex-col">
      <header className="no-print sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4">
          <Link href="/student" className="flex min-w-0 items-center gap-2.5 font-naskh text-[1.05rem] font-bold text-ink">
            <BrandMark size={26} />
            <span className="truncate">{settings.platformName}</span>
          </Link>
          <form action={studentLogoutAction}>
            <button className="-me-2 flex h-10 items-center gap-1.5 rounded-md px-2 text-sm text-muted hover:text-ink">
              <LogoutIcon size={18} />
              خروج
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-12 pt-6">{children}</main>
    </div>
  );
}
