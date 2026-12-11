import Link from "next/link";
import { cx } from "./ui";

export interface Column {
  key: string;
  label: string;
  value: number | null;
  /** نص التلميح عند المرور (بدله بتنكتب القيمة) */
  note?: React.ReactNode;
  href?: string;
}

/**
 * رسم أعمدة بسيط بدون مكتبات: سلسلة وحدة بلون واحد، شبكة خفيفة، تلميح عند المرور.
 * max: أعلى قيمة بالمحور. ticks: خطوط الشبكة. format: كيف تنكتب القيمة.
 */
export function ColumnChart({
  title,
  data,
  max,
  ticks,
  format = (v) => String(v),
  height = 180,
  empty = "لا توجد بيانات بعد.",
}: {
  title: string;
  data: Column[];
  max: number;
  ticks: number[];
  format?: (v: number) => string;
  height?: number;
  empty?: string;
}) {
  if (data.every((d) => d.value === null)) {
    return <p className="px-5 py-10 text-center text-sm text-muted">{empty}</p>;
  }
  const top = Math.max(max, 1);
  return (
    <figure className="px-4 pb-4 pt-6 sm:px-5">
      <div className="flex gap-2" style={{ height }}>
        {/* المحور: أرقام الشبكة على اليمين (بداية السطر بالعربي) */}
        <div className="relative w-8 shrink-0 text-[0.68rem] text-muted" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="tabular absolute end-0 translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
              {format(t)}
            </span>
          ))}
        </div>

        <div className="relative flex-1">
          {/* خطوط الشبكة */}
          {ticks.map((t) => (
            <div
              key={t}
              aria-hidden
              className={cx("absolute inset-x-0 border-t", t === 0 ? "border-ink/25" : "border-dashed border-line")}
              style={{ bottom: `${(t / top) * 100}%` }}
            />
          ))}

          {/* الأعمدة */}
          <div className="absolute inset-0 flex items-end gap-1.5 sm:gap-3">
            {data.map((d) => {
              const h = !d.value ? 0 : Math.max(1.5, (d.value / top) * 100);
              const bar = (
                <div className="group relative flex h-full flex-1 items-end justify-center">
                  {d.value !== null && (
                    <>
                      <div
                        className="w-full max-w-11 rounded-t-[4px] bg-ink transition-colors group-hover:bg-gilt"
                        style={{ height: `${h}%` }}
                      />
                      {/* التلميح */}
                      <div
                        role="tooltip"
                        className="pointer-events-none absolute z-10 -translate-y-2 whitespace-nowrap rounded-md bg-ink-900 px-2.5 py-1.5 text-center text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                        style={{ bottom: `${h}%` }}
                      >
                        <div className="font-medium">{d.label}</div>
                        <div className="tabular text-white/80">
                          {d.note ?? format(d.value)}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
              return d.href ? (
                <Link
                  key={d.key}
                  href={d.href}
                  aria-label={`${d.label}: ${d.value === null ? "—" : format(d.value)}`}
                  className="flex h-full flex-1 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {bar}
                </Link>
              ) : (
                <div key={d.key} className="flex h-full flex-1">
                  {bar}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* أسماء الأعمدة */}
      <div className="mt-2 flex gap-2">
        <div className="w-8 shrink-0" />
        <div className="flex flex-1 gap-1.5 sm:gap-3">
          {data.map((d) => (
            <div
              key={d.key}
              dir={/^\d/.test(d.label) ? "ltr" : undefined}
              className={cx(
                "tabular min-w-0 flex-1 text-center text-[0.7rem] leading-[1.15rem] text-muted",
                /^\d/.test(d.label) ? "whitespace-nowrap" : "[overflow-wrap:anywhere]",
              )}
            >
              {d.label}
            </div>
          ))}
        </div>
      </div>

      {/* نسخة جدول لقارئ الشاشة */}
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.label}</th>
              <td>{d.value === null ? "—" : format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** خطوات شبكة مرتبة لعدّ (0، 2، 4...) */
export function countTicks(maxCount: number) {
  const m = Math.max(1, maxCount);
  const step = m <= 4 ? 1 : m <= 10 ? 2 : m <= 20 ? 5 : 10;
  const top = Math.ceil(m / step) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= top; t += step) ticks.push(t);
  return { top, ticks };
}
