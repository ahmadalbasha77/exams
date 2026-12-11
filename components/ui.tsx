import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import Link from "next/link";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "danger" | "gilt";
const variants: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-ink-soft active:bg-ink-900 disabled:bg-ink/45",
  secondary: "bg-white text-ink border border-line hover:border-ink/35 hover:bg-ink-50 active:bg-ink-100",
  ghost: "text-ink hover:bg-ink-50 active:bg-ink-100",
  danger: "bg-white text-wrong border border-wrong/30 hover:bg-wrong-50",
  gilt: "bg-gilt text-white hover:brightness-110 active:brightness-95",
};
// أحجام مريحة للمس: الزر العادي 44px على الموبايل
const sizes = { sm: "h-9 px-3 text-sm", md: "h-11 px-4 text-sm sm:h-10", lg: "h-13 px-6 text-base" };

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof sizes }) {
  return (
    <button
      className={cx(
        "inline-flex select-none items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed whitespace-nowrap",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  download,
}: {
  href: string;
  variant?: Variant;
  size?: keyof typeof sizes;
  className?: string;
  children: ReactNode;
  /** رابط تنزيل ملف (بدون تنقل داخلي) */
  download?: boolean;
}) {
  const cls = cx(
    "inline-flex select-none items-center justify-center gap-2 rounded-lg font-medium transition-colors whitespace-nowrap",
    variants[variant],
    sizes[size],
    className,
  );
  if (download) {
    return (
      <a href={href} download className={cls}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}

// حجم الخط 16px على الموبايل حتى ما يعمل الآيفون تكبير تلقائي عند الكتابة
const field =
  "w-full rounded-lg border border-line bg-white px-3 text-base text-text placeholder:text-muted/70 transition-colors focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/15 disabled:bg-paper sm:text-sm";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(field, "h-12 sm:h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(field, "py-2 leading-7", className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx(field, "h-12 sm:h-10", className)} {...props} />;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-text">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-xl border border-line bg-white", className)}>
      {(title || action) && (
        <header className="flex min-h-13 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <h2 className="font-semibold text-text">{title}</h2>
          {action}
        </header>
      )}
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

type Tone = "ink" | "gilt" | "right" | "wrong" | "muted";
const tones: Record<Tone, string> = {
  ink: "bg-ink-50 text-ink",
  gilt: "bg-gilt-50 text-gilt",
  right: "bg-good-50 text-good",
  wrong: "bg-wrong-50 text-wrong",
  muted: "bg-paper text-muted",
};
export function Badge({ tone = "ink", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone])}>
      {children}
    </span>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="font-naskh text-[1.7rem] font-bold leading-tight text-ink sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1.5 text-sm leading-6 text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap gap-2 sm:w-auto">{actions}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-6 py-10 text-center text-sm leading-6 text-muted">
      {children}
    </div>
  );
}

/** لون العلامة حسب النسبة */
export function scoreTone(p: number | null): Tone {
  if (p === null) return "muted";
  if (p >= 85) return "right";
  if (p >= 60) return "gilt";
  return "wrong";
}

export function Pct({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted">—</span>;
  return <Badge tone={scoreTone(value)}><span className="tabular">{value}%</span></Badge>;
}

export function Notice({ tone = "ink", children }: { tone?: Tone; children: ReactNode }) {
  return <div className={cx("rounded-lg px-4 py-3 text-sm", tones[tone])}>{children}</div>;
}

/** الإطار المذهّب: للعنصر الأهم بالصفحة فقط (اختبار اليوم، العلامة، رأس الدخول) */
export function Folio({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("folio px-5 py-6 sm:px-7 sm:py-7", className)}>{children}</div>;
}

/** رقم مع وصفه (للإحصاءات) */
export function Stat({
  label,
  value,
  sub,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("min-w-0", className)}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="tabular mt-1 text-2xl font-semibold leading-none text-text">{value}</dd>
      {sub && <dd className="mt-1 text-xs text-muted">{sub}</dd>}
    </div>
  );
}

/** عنوان قسم داخل الصفحة */
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[0.95rem] font-semibold text-text">{children}</h2>
      {action}
    </div>
  );
}
