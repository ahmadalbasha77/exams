"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";
import { BookIcon, ExamIcon, HomeIcon, SettingsIcon, StudentsIcon } from "@/components/icons";

const items = [
  { href: "/teacher", label: "الرئيسية", short: "الرئيسية", Icon: HomeIcon },
  { href: "/teacher/exams", label: "الاختبارات", short: "الاختبارات", Icon: ExamIcon },
  { href: "/teacher/students", label: "الطلاب", short: "الطلاب", Icon: StudentsIcon },
  { href: "/teacher/lessons", label: "الدروس والأسئلة", short: "الدروس", Icon: BookIcon },
  { href: "/teacher/settings", label: "الإعدادات", short: "الإعدادات", Icon: SettingsIcon },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/teacher" ? path === "/teacher" : path.startsWith(href));
}

/** القائمة الجانبية (كمبيوتر) */
export function TeacherSideNav() {
  const isActive = useActive();
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map(({ href, label, Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white",
            )}
          >
            {active && <span className="absolute inset-y-2 right-0 w-0.5 rounded-full bg-gilt-soft" />}
            <Icon size={19} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** الشريط السفلي (موبايل) */
export function TeacherTabBar() {
  const isActive = useActive();
  return (
    <nav className="pb-safe no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {items.map(({ href, short, Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium transition-colors",
                active ? "text-ink" : "text-muted",
              )}
            >
              <span
                className={cx(
                  "grid h-7 w-12 place-items-center rounded-full transition-colors",
                  active && "bg-ink-50",
                )}
              >
                <Icon size={21} strokeWidth={active ? 2 : 1.7} />
              </span>
              {short}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
