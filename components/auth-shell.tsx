import { BrandMark } from "./brand-mark";

/** إطار صفحات الدخول: شريط بلون المداد بعنوان المنصة، والنموذج تحته */
export function AuthShell({
  title,
  sub,
  children,
  footer,
  credit,
}: {
  title: string;
  sub?: string;
  /** اسم المعلم والمدرسة تحت العنوان */
  credit?: { teacher: string; school: string };
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col">
      <div className="relative bg-ink px-6 pb-24 pt-16 text-center text-white sm:pt-20">
        <div className="flex justify-center">
          <BrandMark size={60} on="dark" />
        </div>
        <h1 className="mt-5 font-naskh text-[2rem] font-bold leading-tight">{title}</h1>
        {sub && <p className="mt-2 text-sm text-white/60">{sub}</p>}
        {credit && (
          <div className="mt-5 flex flex-col items-center gap-1">
            <span className="h-px w-10 bg-gilt-soft/60" />
            <p className="mt-2 text-[0.95rem] font-semibold text-white/90">{credit.teacher}</p>
            <p className="text-xs text-gilt-soft">{credit.school}</p>
          </div>
        )}
        {/* خطّا التذهيب: صدى إطار صفحة المصحف */}
        <div className="absolute inset-x-0 bottom-3 border-t border-gilt-soft/45" />
        <div className="absolute inset-x-0 bottom-1.5 border-t border-gilt-soft/20" />
      </div>
      <div className="relative z-10 -mt-14 flex-1 px-4 pb-12">
        <div className="mx-auto w-full max-w-sm rounded-xl border border-line bg-white p-6 shadow-[0_12px_32px_-18px_rgb(19_57_47/0.35)]">
          {children}
        </div>
        {footer && <div className="mx-auto mt-6 max-w-sm text-center text-xs leading-5 text-muted">{footer}</div>}
      </div>
    </main>
  );
}
